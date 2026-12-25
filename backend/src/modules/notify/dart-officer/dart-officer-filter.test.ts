import {
  classifyReporter,
  isOfficerOwnershipReport,
  matchReporters,
  uniqueReasons,
} from './dart-officer-filter';

describe('isOfficerOwnershipReport', () => {
  it('accepts dotted and corrected titles', () => {
    expect(isOfficerOwnershipReport('임원ㆍ주요주주특정증권등소유상황보고서')).toBe(true);
    expect(isOfficerOwnershipReport('[기재정정]임원·주요주주특정증권등소유상황보고서')).toBe(true);
  });

  it('rejects unrelated filings', () => {
    expect(isOfficerOwnershipReport('주식등의대량보유상황보고서')).toBe(false);
  });
});

describe('classifyReporter', () => {
  it('matches CEO by title', () => {
    expect(classifyReporter({ isu_exctv_ofcps: '대표이사', isu_main_shrholdr: '임원(등기여부불문)' })).toEqual(['CEO']);
  });

  it('matches major holder categories', () => {
    expect(classifyReporter({ isu_main_shrholdr: '최대주주본인' })).toEqual(['MAJOR']);
    expect(classifyReporter({ isu_main_shrholdr: '10%이상주주' })).toEqual(['MAJOR']);
  });

  it('matches family via 특수관계인 proxy', () => {
    expect(classifyReporter({ isu_main_shrholdr: '최대주주의특수관계인' })).toEqual(['MAJOR', 'FAMILY']);
  });

  it('does not treat a plain officer as 대주주', () => {
    expect(classifyReporter({ isu_exctv_ofcps: '사내이사', isu_main_shrholdr: '임원(등기여부불문)' })).toEqual([]);
  });
});

describe('matchReporters', () => {
  it('keeps only matching rows for the filing', () => {
    const matched = matchReporters(
      [
        { rcept_no: '1', repror: '홍길동', isu_exctv_ofcps: '대표이사', isu_main_shrholdr: '-' },
        { rcept_no: '1', repror: '김사내', isu_exctv_ofcps: '사내이사', isu_main_shrholdr: '임원(등기여부불문)' },
        { rcept_no: '2', repror: '다른공시', isu_exctv_ofcps: '대표이사' },
      ],
      '1',
    );
    expect(matched).toHaveLength(1);
    expect(matched[0].repror).toBe('홍길동');
    expect(uniqueReasons(matched)).toEqual(['CEO']);
  });
});
