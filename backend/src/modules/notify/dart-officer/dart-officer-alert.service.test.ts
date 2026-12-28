jest.mock('../../../config/prisma', () => ({
  commonPrisma: {
    dartOfficerFiling: {
      upsert: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
    dartOfficerAlertRun: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

import { commonPrisma } from '../../../config/prisma';
import { runDartOfficerAlert } from './dart-officer-alert.service';

const filingUpsert = commonPrisma.dartOfficerFiling.upsert as jest.Mock;
const filingFind = commonPrisma.dartOfficerFiling.findMany as jest.Mock;
const filingUpdate = commonPrisma.dartOfficerFiling.updateMany as jest.Mock;
const runFind = commonPrisma.dartOfficerAlertRun.findUnique as jest.Mock;
const runUpsert = commonPrisma.dartOfficerAlertRun.upsert as jest.Mock;

describe('runDartOfficerAlert', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    filingUpsert.mockResolvedValue({});
    filingUpdate.mockResolvedValue({ count: 1 });
    runUpsert.mockResolvedValue({});
    runFind.mockResolvedValue(null);
  });

  it('persists only matched filings and sends one digest', async () => {
    filingFind.mockResolvedValue([
      {
        id: 1,
        corpName: '삼성전자',
        stockCode: '005930',
        rceptNo: '20261222000001',
        reporters: [{ repror: '홍길동', ofcps: '대표이사', irdsCnt: '10', reasons: ['CEO'] }],
      },
    ]);
    const dispatch = jest.fn().mockResolvedValue({ recipients: 1, sent: 1 });

    const result = await runDartOfficerAlert({
      skipLock: true,
      nowDate: () => '20261222',
      listFilings: async () => [
        {
          corp_code: '00126380',
          corp_name: '삼성전자',
          stock_code: '005930',
          report_nm: '임원ㆍ주요주주특정증권등소유상황보고서',
          rcept_no: '20261222000001',
          rcept_dt: '20261222',
        },
        {
          corp_code: '00126380',
          corp_name: '삼성전자',
          stock_code: '005930',
          report_nm: '임원ㆍ주요주주특정증권등소유상황보고서',
          rcept_no: '20261222000002',
          rcept_dt: '20261222',
        },
      ],
      elestock: async () => [
        { rcept_no: '20261222000001', repror: '홍길동', isu_exctv_ofcps: '대표이사', isu_main_shrholdr: '-' },
        {
          rcept_no: '20261222000002',
          repror: '김사내',
          isu_exctv_ofcps: '사내이사',
          isu_main_shrholdr: '임원(등기여부불문)',
        },
      ],
      dispatch,
    });

    expect(filingUpsert).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(String(dispatch.mock.calls[0][0])).toContain('홍길동');
    expect(filingUpdate).toHaveBeenCalled();
    expect(result.status).toBe('success');
    expect(result.matchCount).toBe(1);
  });

  it('sends a 0-count digest when nothing matched', async () => {
    filingFind.mockResolvedValue([]);
    const dispatch = jest.fn().mockResolvedValue({ recipients: 2, sent: 2 });
    const result = await runDartOfficerAlert({
      skipLock: true,
      nowDate: () => '20261222',
      listFilings: async () => [],
      elestock: async () => [],
      dispatch,
    });
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(String(dispatch.mock.calls[0][0])).toContain('0건');
    expect(result.status).toBe('success');
    expect(result.matchCount).toBe(0);
  });
});
