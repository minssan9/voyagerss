import { HttpStatus } from '@nestjs/common';
import { I18nHttpException } from '../../common/i18n-http.exception';
import { TaskService } from './TaskService';

jest.mock('../utils/kst-agenda-window', () => ({
  ...jest.requireActual('../utils/kst-agenda-window'),
  kstAgendaWindow: () => ({
    windowStart: new Date('2000-01-01T00:00:00Z'),
    windowEnd: new Date('2100-01-01T00:00:00Z'),
    todayStart: new Date('2000-01-01T00:00:00Z'),
  }),
}));

const sendTaskUpdatedNotification = jest.fn();
const sendTaskCancelledNotification = jest.fn();

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    $transaction: jest.fn(),
    task: { findUnique: jest.fn(), update: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    taskEmployee: { findUnique: jest.fn(), count: jest.fn(), update: jest.fn(), findMany: jest.fn() },
    teamMember: { findMany: jest.fn() },
  },
}));

jest.mock('./NotificationService', () => ({
  NotificationService: jest.fn().mockImplementation(() => ({
    sendJoinApprovedNotification: jest.fn(),
    sendTaskClosedNotification: jest.fn(),
    sendTaskUpdatedNotification,
    sendTaskCancelledNotification,
  })),
}));

describe('TaskService', () => {
  const service = new TaskService();
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;
  const adminUser = { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('approveJoinRequest rejects when approved count already equals workerCount', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({ id: 9, taskId: 1, status: 'PENDING' });
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      createdBy: 1,
      teamId: 1,
      team: { teamMembers: [] },
    });
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        taskEmployee: {
          findUnique: jest.fn().mockResolvedValue({ id: 9, taskId: 1, status: 'PENDING' }),
          count: jest.fn().mockResolvedValue(1),
          update: jest.fn(),
        },
        task: {
          findUnique: jest.fn().mockResolvedValue({ id: 1, workerCount: 1 }),
          update: jest.fn(),
        },
      };
      return cb(tx);
    });

    await expect(service.approveJoinRequest(9, adminUser)).rejects.toBeInstanceOf(I18nHttpException);
    await expect(service.approveJoinRequest(9, adminUser)).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
    });
  });

  it('approveJoinRequest succeeds when capacity remains', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({ id: 9, taskId: 1, status: 'PENDING' });
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      createdBy: 1,
      teamId: 1,
      team: { teamMembers: [] },
    });
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        taskEmployee: {
          findUnique: jest.fn().mockResolvedValue({ id: 9, taskId: 1, accountId: 2, status: 'PENDING' }),
          count: jest.fn().mockResolvedValue(0),
          update: jest.fn().mockResolvedValue({ id: 9, taskId: 1, accountId: 2, status: 'APPROVED' }),
        },
        task: {
          findUnique: jest.fn().mockResolvedValue({ id: 1, workerCount: 2 }),
          update: jest.fn().mockResolvedValue({ id: 1, workerCount: 2, currentWorkerCount: 1 }),
        },
      };
      return cb(tx);
    });

    const result = await service.approveJoinRequest(9, adminUser);
    expect(result.status).toBe('APPROVED');
  });

  it('approveJoinRequest refuses a leader of another team', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({ id: 9, taskId: 1, status: 'PENDING' });
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      createdBy: 99,
      teamId: 2,
      team: { teamMembers: [{ accountId: 6, role: 'LEADER' }] },
    });
    await expect(
      service.approveJoinRequest(9, { accountId: 5, email: 'l@x.com', roles: ['TEAM_LEADER'] }),
    ).rejects.toMatchObject({ code: 'workschd.task.forbidden' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('getTaskById hides phone and email for other helpers', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      createdBy: 99,
      teamId: 2,
      shop: {},
      team: { teamMembers: [{ accountId: 7, role: 'MEMBER' }] },
      taskEmployees: [
        {
          accountId: 7,
          account: { accountId: 7, username: 'me', email: 'me@x.com', phone: '010' },
        },
        {
          accountId: 8,
          account: { accountId: 8, username: 'peer', email: 'p@x.com', phone: '011' },
        },
      ],
    });
    const task = await service.getTaskById(1, { accountId: 7, email: 'me@x.com', roles: ['HELPER'] });
    const peer = task!.taskEmployees.find((e) => e.accountId === 8)!.account as { email?: string; phone?: string };
    expect(peer.email).toBeUndefined();
    expect(peer.phone).toBeUndefined();
    const mine = task!.taskEmployees.find((e) => e.accountId === 7)!.account as { email?: string };
    expect(mine.email).toBe('me@x.com');
  });

  it('getTaskById does not crash without accountId', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      createdBy: 99,
      teamId: 2,
      shop: {},
      team: { teamMembers: [] },
      taskEmployees: [
        { accountId: 8, account: { accountId: 8, username: 'peer', email: 'p@x.com', phone: '011' } },
      ],
    });
    const task = await service.getTaskById(1, { email: 'anon@x.com', roles: [] });
    expect(task!.taskEmployees[0].account).toEqual({ accountId: 8, username: 'peer' });
  });

  it('createTask rejects invalid period', async () => {
    await expect(
      service.createTask(
        {
          title: 't',
          startDateTime: '2026-01-02T00:00:00+09:00',
          endDateTime: '2026-01-01T00:00:00+09:00',
        },
        1,
      ),
    ).rejects.toBeInstanceOf(I18nHttpException);
  });

  it('updateTask rejects merged invalid period on partial date update', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      status: 'OPEN',
      startDateTime: new Date('2026-01-05T00:00:00Z'),
      endDateTime: new Date('2026-01-06T00:00:00Z'),
      shopId: 2,
    });
    await expect(
      service.updateTask(1, { endDateTime: '2026-01-04T00:00:00Z' }),
    ).rejects.toBeInstanceOf(I18nHttpException);
  });

  async function flushImmediate() {
    await new Promise((r) => setImmediate(r));
  }

  it('updateTask notifies on cancel', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 3,
      status: 'OPEN',
      startDateTime: new Date('2026-01-05T00:00:00Z'),
      endDateTime: new Date('2026-01-06T00:00:00Z'),
      shopId: 2,
    });
    prisma.task.update.mockResolvedValue({ id: 3 });
    await service.updateTask(3, { status: 'CANCELLED' });
    await flushImmediate();
    expect(sendTaskCancelledNotification).toHaveBeenCalledWith(3);
    expect(sendTaskUpdatedNotification).not.toHaveBeenCalled();
  });

  it('updateTask notifies on schedule change', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 4,
      status: 'OPEN',
      startDateTime: new Date('2026-01-05T00:00:00Z'),
      endDateTime: new Date('2026-01-06T00:00:00Z'),
      shopId: 2,
    });
    prisma.task.update.mockResolvedValue({ id: 4 });
    await service.updateTask(4, { startDateTime: '2026-01-05T12:00:00Z' });
    await flushImmediate();
    expect(sendTaskUpdatedNotification).toHaveBeenCalledWith(4);
  });

  it('updateTask skips notification for title-only edit', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 5,
      status: 'OPEN',
      startDateTime: new Date('2026-01-05T00:00:00Z'),
      endDateTime: new Date('2026-01-06T00:00:00Z'),
      shopId: 2,
    });
    prisma.task.update.mockResolvedValue({ id: 5 });
    await service.updateTask(5, { title: 'new title' });
    await flushImmediate();
    expect(sendTaskUpdatedNotification).not.toHaveBeenCalled();
    expect(sendTaskCancelledNotification).not.toHaveBeenCalled();
  });

  it('getAgenda hides other helpers when canManage is false', async () => {
    prisma.teamMember.findMany.mockResolvedValue([]);
    prisma.task.findMany.mockResolvedValue([
      {
        id: 10,
        createdBy: 99,
        teamId: 1,
        startDateTime: new Date('2099-01-01T00:00:00Z'),
        endDateTime: new Date('2099-01-02T00:00:00Z'),
        status: 'OPEN',
        shop: { id: 1, name: 'S', address: null, district: null },
        team: { id: 1, name: 'T' },
        taskEmployees: [
          {
            id: 1,
            accountId: 7,
            status: 'APPROVED',
            appliedAt: new Date(),
            joinedAt: null,
            leftAt: null,
            account: { username: 'me', phone: '010' },
          },
          {
            id: 2,
            accountId: 8,
            status: 'APPROVED',
            appliedAt: new Date(),
            joinedAt: null,
            leftAt: null,
            account: { username: 'other', phone: '011' },
          },
        ],
      },
    ]);
    const result = await service.getAgenda({
      accountId: 7,
      email: 'me@x.com',
      roles: ['HELPER'],
    });
    expect(result.tasks[0].canManage).toBe(false);
    expect(result.tasks[0].taskEmployees).toHaveLength(1);
    expect(result.tasks[0].taskEmployees[0].account.username).toBe('me');
  });
});
