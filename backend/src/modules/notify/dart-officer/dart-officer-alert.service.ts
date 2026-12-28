import { commonPrisma } from '../../../config/prisma';
import { releaseLock, tryAcquireLock } from '../../primary-data/repository/primary-data-repository';
import { fetchElestock, fetchOfficerOwnershipFilings, type DartListItem } from './dart-officer-client';
import { matchReporters, uniqueReasons, type ElestockRow, type MatchedReporter } from './dart-officer-filter';
import { buildDigestText, type DigestFiling } from './dart-officer-message';
import { kstYyyymmdd } from './kst-date';
import { dispatchDigest } from '../senders/notify-dispatcher';

const LOCK_NAME = 'dart_officer_alert';
const LOCK_TTL_SEC = 600;

export interface AlertRunResult {
  status: 'skipped' | 'success' | 'error';
  matchCount: number;
  recipients: number;
  sent: number;
  reason?: string;
}

export interface AlertDeps {
  listFilings: () => Promise<DartListItem[]>;
  elestock: (corpCode: string) => Promise<ElestockRow[]>;
  dispatch: (text: string) => Promise<{ recipients: number; sent: number }>;
  nowDate: () => string;
  skipLock?: boolean;
}

const defaultDeps: AlertDeps = {
  listFilings: () => fetchOfficerOwnershipFilings(),
  elestock: (corpCode) => fetchElestock(corpCode),
  dispatch: dispatchDigest,
  nowDate: () => kstYyyymmdd(),
};

function toDigest(row: {
  corpName: string;
  stockCode: string | null;
  rceptNo: string;
  reporters: unknown;
}): DigestFiling {
  const reporters = Array.isArray(row.reporters) ? (row.reporters as MatchedReporter[]) : [];
  return {
    corpName: row.corpName,
    stockCode: row.stockCode,
    rceptNo: row.rceptNo,
    reporters: reporters.map((r) => ({
      repror: r.repror,
      ofcps: r.ofcps,
      irdsCnt: r.irdsCnt,
      reasons: r.reasons,
    })),
  };
}

export async function runDartOfficerAlert(overrides: Partial<AlertDeps> = {}): Promise<AlertRunResult> {
  const deps = { ...defaultDeps, ...overrides };
  const runDate = deps.nowDate();
  const holder = `dart:${runDate}:${Date.now()}`;

  if (!deps.skipLock) {
    const locked = await tryAcquireLock(LOCK_NAME, holder, LOCK_TTL_SEC);
    if (!locked) {
      return { status: 'skipped', matchCount: 0, recipients: 0, sent: 0, reason: 'lock held' };
    }
  }

  try {
    const filings = await deps.listFilings();
    const byCorp = new Map<string, DartListItem[]>();
    for (const item of filings) {
      const list = byCorp.get(item.corp_code) ?? [];
      list.push(item);
      byCorp.set(item.corp_code, list);
    }

    let corpFailed = false;
    for (const [corpCode, items] of byCorp) {
      let rows: ElestockRow[];
      try {
        rows = await deps.elestock(corpCode);
      } catch (err) {
        corpFailed = true;
        console.warn('[dart-officer] elestock failed', corpCode, (err as Error).message);
        continue;
      }
      if (rows.length === 0) {
        corpFailed = true;
        continue;
      }
      for (const item of items) {
        const reporters = matchReporters(rows, item.rcept_no);
        if (reporters.length === 0) {
          const anyForReceipt = rows.some((r) => !r.rcept_no || r.rcept_no === item.rcept_no);
          if (!anyForReceipt) corpFailed = true;
          continue;
        }
        await commonPrisma.dartOfficerFiling.upsert({
          where: { rceptNo: item.rcept_no },
          create: {
            rceptNo: item.rcept_no,
            corpCode: item.corp_code,
            corpName: item.corp_name,
            stockCode: item.stock_code || null,
            reportNm: item.report_nm,
            rceptDt: item.rcept_dt,
            matchReasons: uniqueReasons(reporters).join(','),
            reporters: JSON.parse(JSON.stringify(reporters)),
          },
          update: {},
        });
      }
    }

    const pending = await commonPrisma.dartOfficerFiling.findMany({
      where: { notifiedAt: null },
      orderBy: { rceptNo: 'asc' },
    });

    const alreadyRan = await commonPrisma.dartOfficerAlertRun.findUnique({ where: { runDate } });
    if (pending.length === 0 && alreadyRan) {
      return { status: 'skipped', matchCount: 0, recipients: 0, sent: 0, reason: 'already sent today' };
    }
    if (pending.length === 0 && corpFailed) {
      return { status: 'error', matchCount: 0, recipients: 0, sent: 0, reason: 'elestock incomplete' };
    }

    const text = buildDigestText(runDate, pending.map(toDigest));
    const { recipients, sent } = await deps.dispatch(text);

    if (pending.length > 0) {
      await commonPrisma.dartOfficerFiling.updateMany({
        where: { id: { in: pending.map((p) => p.id) } },
        data: { notifiedAt: new Date() },
      });
    }

    await commonPrisma.dartOfficerAlertRun.upsert({
      where: { runDate },
      create: { runDate, matchCount: pending.length },
      update: { matchCount: pending.length, sentAt: new Date() },
    });

    return { status: 'success', matchCount: pending.length, recipients, sent };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[dart-officer] run failed', msg);
    return { status: 'error', matchCount: 0, recipients: 0, sent: 0, reason: msg };
  } finally {
    if (!deps.skipLock) {
      await releaseLock(LOCK_NAME, holder).catch(() => undefined);
    }
  }
}
