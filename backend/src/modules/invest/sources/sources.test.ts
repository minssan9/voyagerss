import { parseYahooChartResponse } from './yahoo-chart.source';
import { parseFredCsv } from './fred-csv.source';
import {
  formatEcosPeriod,
  normalizeEcosTime,
  parseEcosRows,
  parseEcosSymbol,
} from './ecos.source';

describe('invest data source parsers', () => {
  it('parses Yahoo Finance chart payload and drops null/NaN points', () => {
    const parsed = parseYahooChartResponse({
      chart: {
        result: [
          {
            timestamp: [1735776000, 1735862400, 1736121600],
            indicators: {
              quote: [{ close: [2650.5, null, 2675.25] }],
              adjclose: [{ adjclose: [2650.5, null, 2675.25] }],
            },
          },
        ],
      },
    });
    expect(parsed).toEqual([
      { obsDate: '2025-01-02', value: 2650.5, sourceRawDate: '1735776000' },
      { obsDate: '2025-01-06', value: 2675.25, sourceRawDate: '1736121600' },
    ]);
  });

  it('throws on Yahoo API error object', () => {
    expect(() =>
      parseYahooChartResponse({
        chart: { error: { code: 'Not Found', description: 'No data found' } },
      }),
    ).toThrow(/Not Found/);
  });

  it('parses FRED CSV skipping missing dot values', () => {
    const csv = [
      'observation_date,M2SL',
      '2025-01-01,21500.4',
      '2025-02-01,.',
      '2025-03-01,21720.8',
    ].join('\n');
    expect(parseFredCsv(csv)).toEqual([
      { obsDate: '2025-01-01', value: 21500.4, sourceRawDate: '2025-01-01' },
      { obsDate: '2025-03-01', value: 21720.8, sourceRawDate: '2025-03-01' },
    ]);
  });

  it('parses ECOS symbol, formats periods, and normalizes monthly/daily rows', () => {
    expect(parseEcosSymbol('161Y005:M:BBHS00')).toEqual({
      statCode: '161Y005',
      cycle: 'M',
      itemCode1: 'BBHS00',
      itemCode2: undefined,
    });
    expect(formatEcosPeriod('2026-04-15', 'M')).toBe('202604');
    expect(formatEcosPeriod('2026-04-15', 'D')).toBe('20260415');
    expect(normalizeEcosTime('202610', 'M')).toBe('2026-10-01');
    expect(normalizeEcosTime('20261015', 'D')).toBe('2026-10-15');

    const rows = parseEcosRows(
      [
        { TIME: '202601', DATA_VALUE: '4,113,522.3' },
        { TIME: '202602', DATA_VALUE: '4145000.5' },
      ],
      'M',
    );
    expect(rows).toEqual([
      { obsDate: '2026-01-01', value: 4113522.3, sourceRawDate: '202601' },
      { obsDate: '2026-02-01', value: 4145000.5, sourceRawDate: '202602' },
    ]);
  });
});
