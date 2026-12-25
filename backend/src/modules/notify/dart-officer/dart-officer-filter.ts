export type MatchReason = 'CEO' | 'MAJOR' | 'FAMILY';

export interface ElestockRow {
  rcept_no?: string;
  repror?: string;
  isu_exctv_ofcps?: string;
  isu_main_shrholdr?: string;
  sp_stock_lmp_cnt?: string;
  sp_stock_lmp_irds_cnt?: string;
}

export interface MatchedReporter {
  repror: string;
  ofcps: string;
  mainShrholdr: string;
  cnt: string;
  irdsCnt: string;
  reasons: MatchReason[];
}

export function normalizeText(value: string | undefined | null): string {
  return String(value ?? '')
    .replace(/\[(기재정정|첨부정정|첨부추가)\]/g, '')
    .replace(/[ㆍ·./\s]/g, '');
}

export function isOfficerOwnershipReport(reportNm: string | undefined | null): boolean {
  const n = normalizeText(reportNm);
  return n.includes('임원') && n.includes('주요주주') && n.includes('소유상황보고서');
}

export function classifyReporter(row: ElestockRow): MatchReason[] {
  const reasons: MatchReason[] = [];
  const ofcps = normalizeText(row.isu_exctv_ofcps);
  const holder = normalizeText(row.isu_main_shrholdr);

  if (ofcps.includes('대표이사') || ofcps.includes('대표집행임원')) reasons.push('CEO');
  if (holder.includes('최대주주') || holder.includes('10%이상') || holder.includes('주요주주')) {
    reasons.push('MAJOR');
  }
  // shortcut: elestock has no 배우자/자녀 field; 특수관계인 is the family proxy and also matches affiliates
  if (holder.includes('특수관계')) reasons.push('FAMILY');
  return reasons;
}

export function matchReporters(rows: ElestockRow[], rceptNo: string): MatchedReporter[] {
  const matched: MatchedReporter[] = [];
  for (const row of rows) {
    if ((row.rcept_no ?? '') !== rceptNo) continue;
    const reasons = classifyReporter(row);
    if (reasons.length === 0) continue;
    matched.push({
      repror: row.repror ?? '',
      ofcps: row.isu_exctv_ofcps ?? '',
      mainShrholdr: row.isu_main_shrholdr ?? '',
      cnt: row.sp_stock_lmp_cnt ?? '',
      irdsCnt: row.sp_stock_lmp_irds_cnt ?? '',
      reasons,
    });
  }
  return matched;
}

export function uniqueReasons(reporters: MatchedReporter[]): MatchReason[] {
  const set = new Set<MatchReason>();
  for (const r of reporters) for (const reason of r.reasons) set.add(reason);
  return (['CEO', 'MAJOR', 'FAMILY'] as MatchReason[]).filter((r) => set.has(r));
}
