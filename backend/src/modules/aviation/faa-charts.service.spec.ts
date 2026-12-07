import { cycleAt, isValidPdfName, parseMetafile } from './faa-charts.service';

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
