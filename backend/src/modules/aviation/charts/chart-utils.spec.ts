import { classifyChartLabel, parseJudgeSymbolsPayload, parseTesseractTsv, pctToPx } from './chart-utils';

describe('pctToPx', () => {
  it('maps 0,0 to top-left and 100,100 to bottom-right', () => {
    expect(pctToPx(0, 0, 1000, 500)).toEqual({ pxX: 0, pxY: 0 });
    expect(pctToPx(100, 100, 1000, 500)).toEqual({ pxX: 999, pxY: 499 });
    expect(pctToPx(50, 25, 200, 100)).toEqual({ pxX: 100, pxY: 25 });
  });

  it('clamps out-of-range percentages', () => {
    expect(pctToPx(-10, 150, 100, 100)).toEqual({ pxX: 0, pxY: 99 });
  });
});

describe('parseJudgeSymbolsPayload', () => {
  it('parses symbols array from extended judge bodies', () => {
    const symbols = parseJudgeSymbolsPayload({
      symbols: [{ kind: 'navaid', label: 'LGC', xPct: 10, yPct: 20, conf: 0.9 }],
    });
    expect(symbols).toHaveLength(1);
    expect(symbols[0]).toMatchObject({ kind: 'navaid', label: 'LGC' });
  });

  it('returns empty for probability-only responses', () => {
    expect(parseJudgeSymbolsPayload({ probability: 0.8 })).toEqual([]);
  });
});

describe('classifyChartLabel / parseTesseractTsv', () => {
  it('classifies fix and runway tokens', () => {
    expect(classifyChartLabel('HABUK')).toEqual({ kind: 'fix', label: 'HABUK' });
    expect(classifyChartLabel('RWY 09')).toEqual({ kind: 'rwy', label: 'RWY 09' });
    expect(classifyChartLabel('VOR')).toEqual({ kind: 'navaid', label: 'VOR' });
  });

  it('parses tesseract TSV into percent symbols', () => {
    const header =
      'level\tpage_num\tblock_num\tpar_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext';
    const row = `5\t1\t1\t1\t1\t1\t100\t50\t40\t20\t88\tHABUK`;
    const symbols = parseTesseractTsv(`${header}\n${row}`, 1000, 500);
    expect(symbols).toHaveLength(1);
    expect(symbols[0].label).toBe('HABUK');
    expect(symbols[0].xPct).toBeCloseTo(12, 0);
    expect(symbols[0].yPct).toBeCloseTo(12, 0);
  });
});