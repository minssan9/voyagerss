import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { assetPrisma as prisma } from '../../../config/prisma';
import { configService } from '../../../config/config-service';
import { TossClient, TossHoldingItem } from './toss-client';

const BROKER = 'TOSS';

export type ChannelResult = { status: 'sent' | 'skipped' | 'failed'; error?: string };

// Telegram 은 응답 description(예: chat not found)이 원인을 알려줌. 토큰이 담긴 URL 은 노출하지 않음
async function settle(p: Promise<boolean>): Promise<ChannelResult> {
  try {
    return { status: (await p) ? 'sent' : 'skipped' };
  } catch (err) {
    const e = err as { message?: string; response?: { data?: { description?: string } | string } };
    const data = e.response?.data;
    return { status: 'failed', error: (typeof data === 'object' ? data?.description : data) || e.message || 'unknown error' };
  }
}

export interface AlertThresholds {
  lossRate: number;
  dailyRate: number;
}

export interface AccountSnapshot {
  accountSeq: number;
  usdKrw: number | null;
  purchaseKrw: number;
  marketValueKrw: number;
  profitKrw: number;
  dailyProfitKrw: number;
  cashKrw: number;
  cashUsd: number;
  items: TossHoldingItem[];
}

/** KST 기준 오늘 날짜를 @db.Date 용 UTC 자정으로 */
export function kstToday(now = new Date()): Date {
  return new Date(new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10));
}

export function summarize(accountSeq: number, items: TossHoldingItem[], usdKrw: number | null, cashKrw: number, cashUsd: number): AccountSnapshot {
  const toKrw = (amount: string, currency: string) => {
    if (currency === 'KRW') return Number(amount);
    if (usdKrw === null) throw new Error('USD holdings present but exchange rate unavailable');
    return Number(amount) * usdKrw;
  };
  const sum = (pick: (i: TossHoldingItem) => string) => items.reduce((acc, i) => acc + toKrw(pick(i), i.currency), 0);
  return {
    accountSeq,
    usdKrw,
    purchaseKrw: sum((i) => i.marketValue.purchaseAmount),
    marketValueKrw: sum((i) => i.marketValue.amount),
    profitKrw: sum((i) => i.profitLoss.amount),
    dailyProfitKrw: sum((i) => i.dailyProfitLoss.amount),
    cashKrw,
    cashUsd,
    items,
  };
}

const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const pct = (r: number) => `${r >= 0 ? '+' : ''}${(r * 100).toFixed(2)}%`;

export function buildAlertMessage(snapshots: AccountSnapshot[], t: AlertThresholds): string {
  const mv = snapshots.reduce((a, s) => a + s.marketValueKrw, 0);
  const purchase = snapshots.reduce((a, s) => a + s.purchaseKrw, 0);
  const profit = snapshots.reduce((a, s) => a + s.profitKrw, 0);
  const daily = snapshots.reduce((a, s) => a + s.dailyProfitKrw, 0);
  const cash = snapshots.reduce((a, s) => a + s.cashKrw + s.cashUsd * (s.usdKrw ?? 0), 0);

  const lines = [
    '[토스증권] 계좌 일일 요약',
    `총자산 ${won(mv + cash)} (평가 ${won(mv)} / 예수금 ${won(cash)})`,
    `누적손익 ${won(profit)} (${pct(purchase ? profit / purchase : 0)})`,
    `일간손익 ${won(daily)} (${pct(mv - daily ? daily / (mv - daily) : 0)})`,
  ];

  const flagged = snapshots
    .flatMap((s) => s.items)
    .flatMap((i) => {
      const reasons: string[] = [];
      if (Number(i.profitLoss.rate) <= t.lossRate) reasons.push(`누적 ${pct(Number(i.profitLoss.rate))}`);
      if (Math.abs(Number(i.dailyProfitLoss.rate)) >= t.dailyRate) reasons.push(`일간 ${pct(Number(i.dailyProfitLoss.rate))}`);
      return reasons.length ? [`• ${i.name}(${i.symbol}) ${reasons.join(', ')}`] : [];
    });
  if (flagged.length) lines.push('', '⚠️ 임계치 도달 종목', ...flagged);
  return lines.join('\n');
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

@Injectable()
export class AssetService {
  toss = new TossClient();

  thresholds(): AlertThresholds {
    return {
      lossRate: Number(configService.get('ASSET_ALERT_LOSS_RATE', '-0.1')),
      dailyRate: Number(configService.get('ASSET_ALERT_DAILY_RATE', '0.05')),
    };
  }

  /** 전 위탁계좌 조회 + 원화 환산. 저장하지 않음 */
  async collect(toss: TossClient = this.toss): Promise<AccountSnapshot[]> {
    const accounts = (await toss.getAccounts()).filter((a) => a.accountType === 'BROKERAGE');
    let usdKrw: number | null = null;
    const snapshots: AccountSnapshot[] = [];

    for (const { accountSeq } of accounts) {
      const holdings = await toss.getHoldings(accountSeq);
      if (usdKrw === null && holdings.items.some((i) => i.currency === 'USD')) usdKrw = await toss.getUsdKrw();
      const [krwCash, usdCash] = await Promise.all([
        toss.getBuyingPower(accountSeq, 'KRW'),
        toss.getBuyingPower(accountSeq, 'USD'),
      ]);
      const cashUsd = Number(usdCash.cashBuyingPower);
      if (usdKrw === null && cashUsd > 0) usdKrw = await toss.getUsdKrw();
      snapshots.push(summarize(accountSeq, holdings.items, usdKrw, Number(krwCash.cashBuyingPower), cashUsd));
    }
    return snapshots;
  }

  async sync(notify = true) {
    const date = kstToday();
    const snapshots = await this.collect();
    for (const snap of snapshots) await this.save(date, snap);

    if (notify) await this.notify(buildAlertMessage(snapshots, this.thresholds()));
    return { date: date.toISOString().slice(0, 10), accounts: snapshots.length, holdings: snapshots.reduce((a, s) => a + s.items.length, 0) };
  }

  private async save(snapshotDate: Date, s: AccountSnapshot) {
    const key = { snapshotDate, broker: BROKER, accountSeq: BigInt(s.accountSeq) };
    const summary = {
      usdKrw: s.usdKrw,
      purchaseKrw: s.purchaseKrw,
      marketValueKrw: s.marketValueKrw,
      profitKrw: s.profitKrw,
      dailyProfitKrw: s.dailyProfitKrw,
      cashKrw: s.cashKrw,
      cashUsd: s.cashUsd,
    };
    const rows = s.items.map((i) => ({
      ...key,
      symbol: i.symbol,
      name: i.name,
      marketCountry: i.marketCountry,
      currency: i.currency,
      quantity: i.quantity,
      avgPrice: i.averagePurchasePrice,
      lastPrice: i.lastPrice,
      purchaseAmount: i.marketValue.purchaseAmount,
      marketValue: i.marketValue.amount,
      profitAmount: i.profitLoss.amount,
      profitRate: i.profitLoss.rate,
      dailyProfitAmount: i.dailyProfitLoss.amount,
      dailyProfitRate: i.dailyProfitLoss.rate,
      marketValueKrw: i.currency === 'KRW' ? Number(i.marketValue.amount) : Number(i.marketValue.amount) * (s.usdKrw ?? 0),
    }));
    // 같은 날 재수집 시 매도된 종목이 남지 않도록 당일 스냅샷을 통째로 교체
    await prisma.$transaction([
      prisma.assetDailySummary.upsert({
        where: { snapshotDate_broker_accountSeq: key },
        create: { ...key, ...summary },
        update: summary,
      }),
      prisma.assetHoldingSnapshot.deleteMany({ where: key }),
      prisma.assetHoldingSnapshot.createMany({ data: rows }),
    ]);
  }

  /** 기존 Telegram 봇(TELEGRAM_BOT_TOKEN)과 Slack 웹훅으로 발송. 한 채널 실패가 다른 채널을 막지 않음 */
  async notify(text: string): Promise<Record<'telegram' | 'slack', ChannelResult>> {
    const [telegram, slack] = await Promise.all([this.sendTelegram(text), this.sendSlack(text)].map(settle));
    if (telegram.status === 'failed') console.warn('[Asset] telegram notify failed', telegram.error);
    if (slack.status === 'failed') console.warn('[Asset] slack notify failed', slack.error);
    return { telegram, slack };
  }

  /** 실제 계좌 데이터 없이 채널 설정만 확인하는 테스트 발송 */
  testNotify() {
    const at = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
    return this.notify(`[토스증권] 알림 테스트 (${at})\n이 메시지가 보이면 계좌 알림 채널 설정이 정상입니다.`);
  }

  private async sendTelegram(text: string): Promise<boolean> {
    const token = configService.get('TELEGRAM_BOT_TOKEN');
    const chatId = configService.get('ASSET_TELEGRAM_CHAT_ID');
    if (!token || !chatId) return false;
    // sendMessage 는 getUpdates/웹훅과 무관하므로 같은 봇을 다른 곳에서 운용 중이어도 충돌하지 않음
    await axios.post(`https://api.telegram.org/bot${token}/sendMessage`, { chat_id: chatId, text }, { timeout: 5000 });
    return true;
  }

  private async sendSlack(text: string): Promise<boolean> {
    const url = configService.get('ASSET_SLACK_WEBHOOK_URL') || configService.get('SLACK_WEBHOOK_URL');
    if (!url) return false;
    await axios.post(url, { text }, { timeout: 5000 });
    return true;
  }

  /** 최근 스냅샷 일자의 계좌 요약 + 보유종목 */
  async overview() {
    const latest = await prisma.assetDailySummary.findFirst({ orderBy: { snapshotDate: 'desc' } });
    if (!latest) return { date: null, summaries: [], holdings: [] };
    const where = { snapshotDate: latest.snapshotDate };
    const [summaries, holdings] = await Promise.all([
      prisma.assetDailySummary.findMany({ where }),
      prisma.assetHoldingSnapshot.findMany({ where, orderBy: { marketValueKrw: 'desc' } }),
    ]);
    return {
      date: latest.snapshotDate.toISOString().slice(0, 10),
      summaries: summaries.map((s) => ({
        accountSeq: Number(s.accountSeq),
        usdKrw: num(s.usdKrw),
        purchaseKrw: Number(s.purchaseKrw),
        marketValueKrw: Number(s.marketValueKrw),
        profitKrw: Number(s.profitKrw),
        dailyProfitKrw: Number(s.dailyProfitKrw),
        cashKrw: Number(s.cashKrw),
        cashUsd: Number(s.cashUsd),
      })),
      holdings: holdings.map((h) => ({
        accountSeq: Number(h.accountSeq),
        symbol: h.symbol,
        name: h.name,
        marketCountry: h.marketCountry,
        currency: h.currency,
        quantity: Number(h.quantity),
        avgPrice: Number(h.avgPrice),
        lastPrice: Number(h.lastPrice),
        marketValue: Number(h.marketValue),
        profitAmount: Number(h.profitAmount),
        profitRate: Number(h.profitRate),
        dailyProfitRate: Number(h.dailyProfitRate),
        marketValueKrw: Number(h.marketValueKrw),
      })),
    };
  }

  /** 일자별 전 계좌 합산 추이 */
  async history(days: number) {
    const from = new Date(kstToday().getTime() - days * 86400_000);
    const rows = await prisma.assetDailySummary.findMany({
      where: { snapshotDate: { gte: from } },
      orderBy: { snapshotDate: 'asc' },
    });
    const byDate = new Map<string, { date: string; marketValueKrw: number; purchaseKrw: number; profitKrw: number; cashKrw: number }>();
    for (const r of rows) {
      const date = r.snapshotDate.toISOString().slice(0, 10);
      const d = byDate.get(date) ?? { date, marketValueKrw: 0, purchaseKrw: 0, profitKrw: 0, cashKrw: 0 };
      d.marketValueKrw += Number(r.marketValueKrw);
      d.purchaseKrw += Number(r.purchaseKrw);
      d.profitKrw += Number(r.profitKrw);
      d.cashKrw += Number(r.cashKrw) + Number(r.cashUsd) * Number(r.usdKrw ?? 0);
      byDate.set(date, d);
    }
    return [...byDate.values()];
  }
}
