import { mkdtempSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cycleAt, FaaChartsService, isValidPdfName, parseMetafile, STORAGE_SENTINEL } from './faa-charts.service';

describe('FaaChartsService.getPdf with CHART_STORAGE_DIR', () => {
  const pdf = Buffer.from('%PDF-1.4 test');
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(async () => new Response(pdf, { status: 200 }));
  });
  afterEach(() => {
    fetchSpy.mockRestore();
    delete process.env.CHART_STORAGE_DIR;
  });

  const flushWrite = () => new Promise((r) => setTimeout(r, 50));

  it('stores on first fetch and serves later requests from storage', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'charts-'));
    writeFileSync(join(dir, STORAGE_SENTINEL), '');
    process.env.CHART_STORAGE_DIR = dir;
    const svc = new FaaChartsService();

    expect(await svc.getPdf('2612', '00913il31.pdf')).toMatchObject({ source: 'faa' });
    await flushWrite();
    expect(existsSync(join(dir, '2612', '00913IL31.PDF'))).toBe(true);
    expect(await svc.getPdf('2612', '00913IL31.PDF')).toEqual({ source: 'storage', body: pdf });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('streams from FAA and writes nothing when the share is not mounted (no sentinel)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'charts-'));
    process.env.CHART_STORAGE_DIR = dir;
    const svc = new FaaChartsService();

    expect(await svc.getPdf('2612', 'A.PDF')).toMatchObject({ source: 'faa' });
    await flushWrite();
    expect(readdirSync(dir)).toEqual([]);
  });

  it('streams from FAA when storage is not configured', async () => {
    expect(await new FaaChartsService().getPdf('2612', 'A.PDF')).toMatchObject({ source: 'faa' });
  });
});

describe('cycleAt', () => {
  it('derives the d-TPP cycle with the 0901Z boundary', () => {
    expect(cycleAt(Date.UTC(2026, 11, 7)).cycle).toBe('2612');
    expect(cycleAt(Date.UTC(2026, 11, 24, 9, 0)).cycle).toBe('2612');
    expect(cycleAt(Date.UTC(2026, 11, 24, 9, 1)).cycle).toBe('2613');
    expect(cycleAt(Date.UTC(2027, 0, 21, 10)).cycle).toBe('2701');
    expect(cycleAt(Date.UTC(2026, 0, 22, 10)).cycle).toBe('2601');
    expect(cycleAt(Date.UTC(2026, 11, 7)).nextEffective).toBe('2026-12-24T09:01:00.000Z');
  });

  it('derives the 56-day Chart Supplement / sectional edition', () => {
    expect(cycleAt(Date.UTC(2026, 11, 7))).toMatchObject({ supplementCycle: '2611', vfrEdition: '10-29-2026' });
    expect(cycleAt(Date.UTC(2026, 11, 25))).toMatchObject({ supplementCycle: '2613', vfrEdition: '12-24-2026' });
  });
});

describe('parseMetafile', () => {
  const rec = (code: string, name: string, pdf: string, action = '') =>
    `<record><chart_code>${code}</chart_code><chart_name>${name}</chart_name><useraction>${action}</useraction><pdf_name>${pdf}</pdf_name></record>`;
  const xml = `<digital_tpp cycle="2612"><state_code ID="GA"><city_name ID="LAGRANGE">
    <airport_name ID="LAGRANGE/CALLAWAY" military="N" apt_ident="LGC" icao_ident="KLGC" alnum="913">
      ${rec('MIN', 'TAKEOFF MINIMUMS', 'SE4TO.PDF')}${rec('IAP', 'ILS OR LOC RWY 31', '00913IL31.PDF', 'C')}${rec('IAP', 'OLD', 'X.PDF', 'D')}
    </airport_name>
    <airport_name ID="LANETT" military="N" apt_ident="7A3" icao_ident="" alnum="1">${rec('DP', 'A &amp; B', '01ab.PDF')}</airport_name>
  </city_name></state_code></digital_tpp>`;

  it('indexes charts by apt_ident and drops deleted records', () => {
    const index = parseMetafile(xml);
    expect(index.get('LGC')?.map((c) => c.pdf)).toEqual(['SE4TO.PDF', '00913IL31.PDF']);
    expect(index.get('7A3')?.[0].name).toBe('A & B');
  });
});

it('rejects pdf names that could escape the d-TPP folder', () => {
  expect(isValidPdfName('00913IL31.PDF')).toBe(true);
  expect(isValidPdfName('../x.PDF')).toBe(false);
  expect(isValidPdfName('xml_data/d-TPP_Metafile.xml')).toBe(false);
});
