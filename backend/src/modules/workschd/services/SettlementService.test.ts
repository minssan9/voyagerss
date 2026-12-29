import { I18nHttpException } from '../../common/i18n-http.exception';
import { SettlementService } from './SettlementService';
import { kstWeekWindow } from '../utils/kst-agenda-window';

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    teamMember: { findMany: jest.fn(), findFirst: jest.fn() },
    taskEmployee: { findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
    taskEmployeePay: { findMany: jest.fn(), upsert: jest.fn() },
    $transaction: jest.fn(),
  },
}));

describe('SettlementService', () => {
  const service = new SettlementService();
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('places Sunday 23:30 KST and Monday 00:10 KST in different weeks', () => {
    const sun = new Date('2026-01-04T23:30:00+09:00');
    const mon = new Date('2026-01-05T00:10:00+09:00');
    expect(kstWeekWindow(sun).weekStart.toISOString()).not.toBe(kstWeekWindow(mon).weekStart.toISOString());
  });

  it('computes 600 minutes and amount 120000 for 11:00-21:00 at 12000', async () => {
    const joined = new Date('2026-01-05T11:00:00+09:00');
    const left = new Date('2026-01-05T21:00:00+09:00');
    prisma.taskEmployee.findMany.mockResolvedValue([
      {
        id: 1,
        accountId: 2,
        joinedAt: joined,
        leftAt: left,
        task: {
          id: 10,
          title: 'T',
          startDateTime: joined,
          endDateTime: left,
          teamId: 1,
          team: { id: 1, name: 'Team' },
          shop: { name: 'Shop' },
        },
        account: { accountId: 2, username: 'Worker' },
      },
    ]);
    prisma.teamMember.findMany.mockResolvedValue([{ teamId: 1, accountId: 2, role: 'MEMBER' }]);
    prisma.taskEmployeePay.findMany.mockResolvedValue([{ taskEmployeeId: 1, hourlyRate: 12000 }]);

    const result = await service.getWeeklySettlement(
      { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
      '2026-01-05',
    );
    expect(result.rows[0].minutes).toBe(600);
    expect(result.rows[0].amount).toBe(120000);
  });

  it('returns null minutes when checkout is missing', async () => {
    prisma.teamMember.findMany.mockResolvedValue([]);
    prisma.taskEmployee.findMany.mockResolvedValue([
      {
        id: 2,
        accountId: 2,
        joinedAt: new Date('2026-01-05T11:00:00+09:00'),
        leftAt: null,
        task: {
          id: 10,
          title: 'T',
          startDateTime: new Date('2026-01-05T09:00:00+09:00'),
          endDateTime: new Date('2026-01-05T22:00:00+09:00'),
          teamId: 1,
          team: { id: 1, name: 'Team' },
          shop: { name: 'Shop' },
        },
        account: { accountId: 2, username: 'Worker' },
      },
    ]);
    prisma.taskEmployeePay.findMany.mockResolvedValue([]);
    const result = await service.getWeeklySettlement(
      { accountId: 2, email: 'w@x.com', roles: ['HELPER'] },
      '2026-01-05',
    );
    expect(result.rows[0].minutes).toBeNull();
    expect(result.rows[0].amount).toBeNull();
  });

  it('scopes helper to own rows only', async () => {
    prisma.teamMember.findMany.mockResolvedValue([{ teamId: 1, role: 'MEMBER' }]);
    prisma.taskEmployee.findMany.mockResolvedValue([]);
    await service.getWeeklySettlement({ accountId: 3, email: 'h@x.com', roles: ['HELPER'] });
    const where = prisma.taskEmployee.findMany.mock.calls[0][0].where;
    expect(where.AND[1]).toEqual({ OR: [{ accountId: 3 }] });
  });

  it.each([
    [['TEAM_LEADER'], [1]],
    [['MANAGER'], [1, 2]],
  ])('scopes %s to teams they lead or manage', async (roles, teams) => {
    prisma.teamMember.findMany.mockResolvedValue([
      { teamId: 1, role: 'LEADER' },
      { teamId: 2, role: 'MEMBER' },
    ]);
    prisma.taskEmployee.findMany.mockResolvedValue([]);
    await service.getWeeklySettlement({ accountId: 3, email: 'h@x.com', roles });
    const where = prisma.taskEmployee.findMany.mock.calls[0][0].where;
    expect(where.AND[1]).toEqual({ OR: [{ accountId: 3 }, { task: { teamId: { in: teams } } }] });
  });

  it('rejects an empty check-in time instead of saving 1970', async () => {
    await expect(
      service.updateAttendanceTime(
        5,
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        { joinedAt: null as unknown as string, leftAt: null },
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);
    expect(prisma.taskEmployee.update).not.toHaveBeenCalled();
  });

  it('returns all rows for admin', async () => {
    prisma.taskEmployee.findMany.mockResolvedValue([]);
    await service.getWeeklySettlement({ accountId: 1, email: 'a@x.com', roles: ['ADMIN'] });
    expect(prisma.teamMember.findMany).not.toHaveBeenCalled();
    const where = prisma.taskEmployee.findMany.mock.calls[0][0].where;
    expect(where.AND[1]).toEqual({});
  });

  it('refuses time edit for a manager of another team', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({
      id: 5,
      status: 'APPROVED',
      task: { status: 'OPEN', teamId: 9 },
    });
    prisma.teamMember.findFirst.mockResolvedValue(null);
    await expect(
      service.updateAttendanceTime(
        5,
        { accountId: 4, email: 'm@x.com', roles: ['MANAGER'] },
        { joinedAt: '2026-01-05T09:00:00.000Z', leftAt: '2026-01-05T18:00:00.000Z' },
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);
  });

  it('rejects leftAt before joinedAt', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({
      id: 5,
      status: 'APPROVED',
      task: { status: 'OPEN', teamId: 9 },
    });
    await expect(
      service.updateAttendanceTime(
        5,
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        { joinedAt: '2026-01-05T18:00:00.000Z', leftAt: '2026-01-05T09:00:00.000Z' },
      ),
    ).rejects.toMatchObject({ code: 'workschd.settlement.leftBeforeJoin' });
  });

  it('rejects invalid pay rate and unknown ids without writing', async () => {
    await expect(
      service.updateHourlyRates(
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        { taskEmployeeIds: [1], hourlyRate: 2_000_000 },
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);
    prisma.taskEmployee.findMany.mockResolvedValue([]);
    await expect(
      service.updateHourlyRates(
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        { taskEmployeeIds: [99], hourlyRate: 10000 },
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('treats missing pay table as null rates', async () => {
    prisma.teamMember.findMany.mockResolvedValue([]);
    prisma.taskEmployee.findMany.mockResolvedValue([
      {
        id: 3,
        accountId: 2,
        joinedAt: new Date('2026-01-05T11:00:00+09:00'),
        leftAt: new Date('2026-01-05T12:00:00+09:00'),
        task: {
          id: 10,
          title: 'T',
          startDateTime: new Date('2026-01-05T09:00:00+09:00'),
          endDateTime: new Date('2026-01-05T22:00:00+09:00'),
          teamId: 1,
          team: { id: 1, name: 'Team' },
          shop: { name: 'Shop' },
        },
        account: { accountId: 2, username: 'Worker' },
      },
    ]);
    prisma.taskEmployeePay.findMany.mockRejectedValue({ code: 'P2021' });
    const result = await service.getWeeklySettlement(
      { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
    );
    expect(result.rows[0].hourlyRate).toBeNull();
  });
});
