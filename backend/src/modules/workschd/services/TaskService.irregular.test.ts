import { I18nHttpException } from '../../common/i18n-http.exception';
import { TaskService } from './TaskService';

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    $transaction: jest.fn(),
    task: { findUnique: jest.fn(), update: jest.fn() },
    taskEmployee: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn(), count: jest.fn(), update: jest.fn() },
  },
}));

const notification = {
  sendJoinRequestNotification: jest.fn(),
  sendJoinApprovedNotification: jest.fn(),
  sendTaskClosedNotification: jest.fn(),
};

jest.mock('./NotificationService', () => ({
  NotificationService: jest.fn().mockImplementation(() => notification),
}));

describe('TaskService irregular recruitment', () => {
  const service = new TaskService();
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lets a USER-style account submit a join request on a scheduled task', async () => {
    prisma.taskEmployee.findFirst.mockResolvedValue(null);
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      status: 'SCHEDULED',
      workerCount: 2,
      currentWorkerCount: 0,
    });
    prisma.taskEmployee.create.mockResolvedValue({ id: 9, taskId: 1, accountId: 4, status: 'PENDING' });

    await expect(service.createJoinRequest(1, 4)).resolves.toMatchObject({ status: 'PENDING' });
  });

  it('blocks join requests when the job is already full', async () => {
    prisma.taskEmployee.findFirst.mockResolvedValue(null);
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      status: 'CLOSED',
      workerCount: 1,
      currentWorkerCount: 1,
    });

    await expect(service.createJoinRequest(1, 4)).rejects.toBeInstanceOf(I18nHttpException);
    expect(prisma.taskEmployee.create).not.toHaveBeenCalled();
  });

  it('closes the task and notifies when the last approval fills capacity', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({ id: 9, taskId: 1, status: 'PENDING' });
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      createdBy: 1,
      teamId: 3,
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
          findUnique: jest.fn().mockResolvedValue({ id: 1, workerCount: 1 }),
          update: jest.fn()
            .mockResolvedValueOnce({ id: 1, workerCount: 1, currentWorkerCount: 1 })
            .mockResolvedValueOnce({ id: 1, status: 'CLOSED' }),
        },
      };
      return cb(tx);
    });

    await expect(
      service.approveJoinRequest(9, { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] }),
    ).resolves.toMatchObject({ status: 'APPROVED' });
    await new Promise((resolve) => setImmediate(resolve));
    expect(notification.sendTaskClosedNotification).toHaveBeenCalledWith(1);
  });

  it('directly assigns a team member without a join request', async () => {
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        task: {
          findUnique: jest.fn().mockResolvedValue({
            id: 1,
            teamId: 3,
            status: 'SCHEDULED',
            workerCount: 2,
            currentWorkerCount: 0,
          }),
          update: jest.fn().mockResolvedValue({ id: 1, workerCount: 2, currentWorkerCount: 1 }),
        },
        teamMember: {
          findFirst: jest.fn().mockResolvedValue({ teamId: 3, accountId: 8 }),
        },
        taskEmployee: {
          findFirst: jest.fn().mockResolvedValue(null),
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn().mockResolvedValue({ id: 11, taskId: 1, accountId: 8, status: 'APPROVED' }),
        },
      };
      return cb(tx);
    });

    await expect(service.assignEmployee(1, 8, 1, ['ADMIN'])).resolves.toMatchObject({ status: 'APPROVED' });
  });

  it('rejects direct assign from a worker role', async () => {
    await expect(service.assignEmployee(1, 8, 4, ['USER'])).rejects.toBeInstanceOf(I18nHttpException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
