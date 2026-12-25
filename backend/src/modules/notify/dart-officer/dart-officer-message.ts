import type { MatchReason } from './dart-officer-filter';

export interface DigestFiling {
  corpName: string;
  stockCode: string | null;
  rceptNo: string;
  reporters: Array<{ repror: string; ofcps: string; irdsCnt: string; reasons: MatchReason[] }>;
}

const REASON_KO: Record<MatchReason, string> = {
  CEO: '대표이사',
  MAJOR: '대주주',
  FAMILY: '가족(특수관계인)',
};

export function dartViewerUrl(rceptNo: string): string {
  return `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${encodeURIComponent(rceptNo)}`;
}

export function buildDigestText(runDate: string, filings: DigestFiling[]): string {
  const md = `${runDate.slice(4, 6)}/${runDate.slice(6, 8)}`;
  if (filings.length === 0) {
    return `[DART] 임원·주요주주 소유상황 0건 (${md})\n대표이사·대주주·가족 해당 공시가 없습니다.`;
  }
  const lines = [`[DART] 임원·주요주주 소유상황 ${filings.length}건 (${md})`];
  for (const f of filings) {
    const code = f.stockCode ? `(${f.stockCode})` : '';
    for (const r of f.reporters) {
      const reasons = r.reasons.map((x) => REASON_KO[x]).join(',');
      const delta = r.irdsCnt ? ` ${r.irdsCnt}주` : '';
      lines.push(`• ${f.corpName}${code} ${r.repror} / ${r.ofcps || reasons}${delta}`);
    }
    lines.push(`  ${dartViewerUrl(f.rceptNo)}`);
  }
  return lines.join('\n');
}

export function buildDigestHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<pre style="font-family:sans-serif;white-space:pre-wrap">${escaped}</pre>`;
}
