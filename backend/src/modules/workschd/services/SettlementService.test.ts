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

  it('pays fixed dailyRate regardless of check-in time and computes FLOOR_30 / CEIL_30 overtime past scheduled end', async () => {
    const start = new Date('2026-01-05T09:00:00+09:00');
    const end = new Date('2026-01-05T18:00:00+09:00');
    prisma.taskEmployee.findMany.mockResolvedValue([
      {
        id: 1,
        accountId: 2,
        joinedAt: new Date('2026-01-05T08:00:00+09:00'), // early check-in
        leftAt: new Date('2026-01-05T18:00:00+09:00'), // on-time checkout
        task: {
          id: 10,
          title: 'Early',
          startDateTime: start,
          endDateTime: end,
          teamId: 1,
          team: { id: 1, name: 'Team' },
          shop: { name: 'Shop' },
        },
        account: { accountId: 2, username: 'WorkerA' },
      },
      {
        id: 2,
        accountId: 3,
        joinedAt: new Date('2026-01-05T11:30:00+09:00'), // late check-in
        leftAt: new Date('2026-01-05T18:45:00+09:00'), // 45m overtime
        task: {
          id: 10,
          title: 'Late+OT',
          startDateTime: start,
          endDateTime: end,
          teamId: 1,
          team: { id: 1, name: 'Team' },
          shop: { name: 'Shop' },
        },
        account: { accountId: 3, username: 'WorkerB' },
      },
      {
        id: 3,
        accountId: 4,
        joinedAt: new Date('2026-01-05T09:00:00+09:00'),
        leftAt: new Date('2026-01-05T18:45:00+09:00'), // 45m overtime with CEIL_30
        task: {
          id: 10,
          title: 'CeilOT',
          startDateTime: start,
          endDateTime: end,
          teamId: 1,
          team: { id: 1, name: 'Team' },
          shop: { name: 'Shop' },
        },
        account: { accountId: 4, username: 'WorkerC' },
      },
    ]);
    prisma.teamMember.findMany.mockResolvedValue([]);
    prisma.taskEmployeePay.findMany.mockResolvedValue([
      {
        taskEmployeeId: 1,
        hourlyRate: 20000,
        dailyRate: 150000,
        overtimeHourlyRate: 20000,
        overtimeRoundingMode: 'FLOOR_30',
      },
      {
        taskEmployeeId: 2,
        hourlyRate: 20000,
        dailyRate: 150000,
        overtimeHourlyRate: 20000,
        overtimeRoundingMode: 'FLOOR_30',
      },
      {
        taskEmployeeId: 3,
        hourlyRate: 20000,
        dailyRate: 150000,
        overtimeHourlyRate: 20000,
        overtimeRoundingMode: 'CEIL_30',
      },
    ]);

    const result = await service.getWeeklySettlement(
      { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
      '2026-01-05',
    );
    const byId = new Map(result.rows.map((r) => [r.taskEmployeeId, r]));

    // Worker 1: early check-in, no overtime -> exact dailyRate
    expect(byId.get(1)).toMatchObject({
      minutes: 600,
      overtimeMinutes: 0,
      billableOvertimeMinutes: 0,
      dailyRate: 150000,
      baseAmount: 150000,
      overtimeAmount: 0,
      amount: 150000,
    });

    // Worker 2: late check-in, 45m overtime -> FLOOR_30 => 30m => +10,000
    expect(byId.get(2)).toMatchObject({
      minutes: 435,
      overtimeMinutes: 45,
      billableOvertimeMinutes: 30,
      baseAmount: 150000,
      overtimeAmount: 10000,
      amount: 160000,
    });

    // Worker 3: on-time check-in, 45m overtime -> CEIL_30 => 60m => +20,000
    expect(byId.get(3)).toMatchObject({
      minutes: 585,
      overtimeMinutes: 45,
      billableOvertimeMinutes: 60,
      overtimeRoundingMode: 'CEIL_30',
      baseAmount: 150000,
      overtimeAmount: 20000,
      amount: 170000,
    });
  });

  it('keeps row pending (null amounts) when checkout is missing even if dailyRate is configured', async () => {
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
          endDateTime: new Date('2026-01-05T18:00:00+09:00'),
          teamId: 1,
          team: { id: 1, name: 'Team' },
          shop: { name: 'Shop' },
        },
        account: { accountId: 2, username: 'Worker' },
      },
    ]);
    prisma.taskEmployeePay.findMany.mockResolvedValue([
      {
        taskEmployeeId: 2,
        hourlyRate: 20000,
        dailyRate: 150000,
        overtimeHourlyRate: 20000,
        overtimeRoundingMode: 'FLOOR_30',
      },
    ]);
    const result = await service.getWeeklySettlement(
      { accountId: 2, email: 'w@x.com', roles: ['HELPER'] },
      '2026-01-05',
    );
    expect(result.rows[0].minutes).toBeNull();
    expect(result.rows[0].overtimeMinutes).toBeNull();
    expect(result.rows[0].billableOvertimeMinutes).toBeNull();
    expect(result.rows[0].baseAmount).toBeNull();
    expect(result.rows[0].overtimeAmount).toBeNull();
    expect(result.rows[0].amount).toBeNull();
  });

  it('recalculates daily and overtime pay immediately on admin time adjustment', async () => {
    const scheduledEnd = new Date('2026-01-05T18:00:00+09:00');
    const joinedAt = new Date('2026-01-05T10:30:00+09:00');
    const leftAt = new Date('2026-01-05T19:15:00+09:00'); // 75m overtime

    prisma.taskEmployee.findUnique.mockResolvedValue({
      id: 5,
      status: 'APPROVED',
      task: { status: 'OPEN', teamId: 1, endDateTime: scheduledEnd },
    });
    prisma.taskEmployee.update.mockResolvedValue({
      id: 5,
      joinedAt,
      leftAt,
    });
    prisma.taskEmployeePay.findMany.mockResolvedValue([
      {
        taskEmployeeId: 5,
        hourlyRate: 18000,
        dailyRate: 140000,
        overtimeHourlyRate: 18000,
        overtimeRoundingMode: 'CEIL_30',
      },
    ]);

    const updated = await service.updateAttendanceTime(
      5,
      { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
      { joinedAt: joinedAt.toISOString(), leftAt: leftAt.toISOString() },
    );

    // 75m CEIL_30 -> 90m -> 1.5h * 18000 = 27000; 140000 + 27000 = 167000
    expect(updated).toMatchObject({
      taskEmployeeId: 5,
      minutes: 525,
      overtimeMinutes: 75,
      billableOvertimeMinutes: 90,
      baseAmount: 140000,
      overtimeAmount: 27000,
      amount: 167000,
    });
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
      task: { status: 'OPEN', teamId: 9, endDateTime: new Date('2026-01-05T18:00:00.000Z') },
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
      task: { status: 'OPEN', teamId: 9, endDateTime: new Date('2026-01-05T18:00:00.000Z') },
    });
    await expect(
      service.updateAttendanceTime(
        5,
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        { joinedAt: '2026-01-05T18:00:00.000Z', leftAt: '2026-01-05T09:00:00.000Z' },
      ),
    ).rejects.toMatchObject({ code: 'workschd.settlement.leftBeforeJoin' });
  });

  it('saves dailyRate, overtimeHourlyRate, and overtimeRoundingMode via updatePayRates', async () => {
    prisma.taskEmployee.findMany.mockResolvedValue([
      { id: 1, status: 'APPROVED' },
      { id: 2, status: 'APPROVED' },
    ]);
    prisma.taskEmployeePay.upsert.mockReturnValue('upsert-op');
    prisma.$transaction.mockResolvedValue([]);

    const res = await service.updatePayRates(
      { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
      {
        taskEmployeeIds: [1, 2, 1],
        dailyRate: 150000,
        overtimeHourlyRate: 20000,
        overtimeRoundingMode: 'CEIL_30',
      },
    );

    expect(res).toEqual({ updated: 2 });
    expect(prisma.taskEmployeePay.upsert).toHaveBeenCalledTimes(2);
    expect(prisma.taskEmployeePay.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { taskEmployeeId: 1 },
        create: expect.objectContaining({
          dailyRate: 150000,
          overtimeHourlyRate: 20000,
          overtimeRoundingMode: 'CEIL_30',
          hourlyRate: 20000,
        }),
        update: expect.objectContaining({
          dailyRate: 150000,
          overtimeHourlyRate: 20000,
          overtimeRoundingMode: 'CEIL_30',
          hourlyRate: 20000,
        }),
      }),
    );
  });

  it('rejects invalid daily/overtime pay rates, invalid rounding mode, and unknown ids without writing', async () => {
    await expect(
      service.updatePayRates(
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        { taskEmployeeIds: [1], dailyRate: -1, overtimeHourlyRate: 10000 },
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);

    await expect(
      service.updatePayRates(
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        { taskEmployeeIds: [1], dailyRate: 150000, overtimeHourlyRate: 2_000_000 },
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);

    await expect(
      service.updatePayRates(
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        {
          taskEmployeeIds: [1],
          dailyRate: 150000,
          overtimeHourlyRate: 15000,
          overtimeRoundingMode: 'INVALID' as any,
        },
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);

    prisma.taskEmployee.findMany.mockResolvedValue([]);
    await expect(
      service.updatePayRates(
        { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
        { taskEmployeeIds: [99], dailyRate: 150000, overtimeHourlyRate: 15000 },
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each(['P2021', 'P2022'])('treats unmigrated pay schema (%s) as null rates', async (code) => {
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
    prisma.taskEmployeePay.findMany.mockRejectedValue({ code });
    const result = await service.getWeeklySettlement(
      { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] },
    );
    expect(result.rows[0].dailyRate).toBeNull();
    expect(result.rows[0].overtimeHourlyRate).toBeNull();
    expect(result.rows[0].overtimeRoundingMode).toBe('FLOOR_30');
    expect(result.rows[0].amount).toBeNull();
  });
});
