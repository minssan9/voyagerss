import { configService } from '../../../config/config-service';
import { httpGetJson } from '../../primary-data/adapters/adapter-utils';
import { isOfficerOwnershipReport, type ElestockRow } from './dart-officer-filter';
import { kstYyyymmdd, kstYyyymmddDaysAgo } from './kst-date';

export interface DartListItem {
  corp_code: string;
  corp_name: string;
  stock_code?: string;
  report_nm: string;
  rcept_no: string;
  rcept_dt: string;
}

export class DartOfficerClientError extends Error {
  constructor(
    message: string,
    readonly status?: string,
  ) {
    super(message);
  }
}

function apiKey(): string {
  return configService.get('DART_API_KEY', '') || process.env.DART_API_KEY || '';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function dartStatus(parsed: unknown): string | undefined {
  if (parsed && typeof parsed === 'object' && 'status' in parsed) {
    return String((parsed as { status?: string }).status ?? '');
  }
  return undefined;
}

export async function fetchOfficerOwnershipFilings(
  fetchImpl?: typeof fetch,
): Promise<DartListItem[]> {
  const key = apiKey();
  if (!key) throw new DartOfficerClientError('DART_API_KEY not configured');

  const lookback = Number(configService.get('DART_OFFICER_LOOKBACK_DAYS', '1')) || 1;
  const maxPages = Number(configService.get('DART_OFFICER_MAX_PAGES', '20')) || 20;
  const end = kstYyyymmdd();
  const start = kstYyyymmddDaysAgo(lookback);
  const items: DartListItem[] = [];

  const loadPage = async (pageNo: number, detailTy: string | null) => {
    const detail = detailTy ? `&pblntf_detail_ty=${detailTy}` : '';
    const url =
      `https://opendart.fss.or.kr/api/list.json?crtfc_key=${encodeURIComponent(key)}` +
      `&bgn_de=${start}&end_de=${end}&pblntf_ty=D${detail}&page_count=100&page_no=${pageNo}`;
    const { parsed } = await httpGetJson(url, fetchImpl);
    const status = dartStatus(parsed);
    if (status && status !== '000' && status !== '013') {
      throw new DartOfficerClientError(`DART list status ${status}`, status);
    }
    const root = (parsed ?? {}) as { list?: DartListItem[]; total_page?: number };
    return { list: root.list ?? [], totalPage: Number(root.total_page ?? 1) || 1, status };
  };

  const collect = async (detailTy: string | null, nameFilter: boolean) => {
    const first = await loadPage(1, detailTy);
    const pages = Math.min(first.totalPage, maxPages);
    const rows = [...first.list];
    for (let page = 2; page <= pages; page++) {
      const next = await loadPage(page, detailTy);
      rows.push(...next.list);
    }
    for (const row of rows) {
      if (!row.rcept_no || !row.corp_code) continue;
      if (nameFilter && !isOfficerOwnershipReport(row.report_nm)) continue;
      items.push(row);
    }
    return first.status;
  };

  const detailStatus = await collect('D002', false);
  if (items.length === 0 && detailStatus === '013') {
    await collect(null, true);
  }
  return items;
}

export async function fetchElestock(
  corpCode: string,
  fetchImpl?: typeof fetch,
): Promise<ElestockRow[]> {
  const key = apiKey();
  if (!key) throw new DartOfficerClientError('DART_API_KEY not configured');
  await sleep(200);
  const url =
    `https://opendart.fss.or.kr/api/elestock.json?crtfc_key=${encodeURIComponent(key)}` +
    `&corp_code=${encodeURIComponent(corpCode)}`;
  const { parsed } = await httpGetJson(url, fetchImpl);
  const status = dartStatus(parsed);
  if (status === '013') return [];
  if (status && status !== '000') {
    throw new DartOfficerClientError(`DART elestock status ${status}`, status);
  }
  const root = (parsed ?? {}) as { list?: ElestockRow[] };
  return root.list ?? [];
}
