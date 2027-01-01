import { loadHtml } from './base-scraper';
import { InhaHospitalScraper } from './inha-hospital';
import { BucheonCatholicScraper } from './bucheon-catholic';
import { BucheonSoonchunhyangScraper } from './bucheon-soonchunhyang';

describe('BaseScraper loadHtml (node-html-parser)', () => {
  it('supports implicit tbody tables for table tbody tr selectors', () => {
    const html = `
      <table>
        <thead><tr><th>빈소</th><th>고인명</th></tr></thead>
        <tr><td>특1호</td><td>홍길동</td><td>김상주</td><td>01-02</td><td>인천가족공원</td></tr>
      </table>
    `;
    const scraper = new InhaHospitalScraper();
    const results = scraper.parse(html);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      roomNumber: '특1호',
      deceasedName: '홍길동',
      chiefMourner: '김상주',
      funeralDate: '01-02',
      burialPlace: '인천가족공원',
    });
  });

  it('supports explicit tbody, toArray(), and HTML entity decoding', () => {
    const html = `
      <table>
        <tbody>
          <tr><td>빈소</td><td>고인명</td><td>상주</td></tr>
          <tr><td>201호</td><td>이순신</td><td>이&amp;김</td><td>01-03</td><td>01-04</td></tr>
        </tbody>
      </table>
    `;
    const scraper = new BucheonCatholicScraper();
    const results = scraper.parse(html);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      roomNumber: '201호',
      deceasedName: '이순신',
      chiefMourner: '이&김',
      religion: '천주교',
    });
  });

  it('supports nth-child, first-child, first(), and missing get() safely', () => {
    const html = `
      <table>
        <tbody>
          <tr><td>3호실</td><td>박영희</td><td>박상주</td><td>01-05</td></tr>
        </tbody>
      </table>
    `;
    const scraper = new BucheonSoonchunhyangScraper();
    const results = scraper.parse(html);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      roomNumber: '3호실',
      deceasedName: '박영희',
      chiefMourner: '박상주',
      funeralDate: '01-05',
    });

    const $ = loadHtml('<div><span>ok</span></div>');
    expect($(undefined).text()).toBe('');
    expect($('span').get(5)).toBeUndefined();
    expect($($('span').get(5)).text()).toBe('');
  });
});
