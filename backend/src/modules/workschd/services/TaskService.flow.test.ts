import { I18nHttpException } from '../../common/i18n-http.exception';
import { TaskService } from './TaskService';

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    $transaction: jest.fn(),
    task: { findUnique: jest.fn(), update: jest.fn() },
    taskEmployee: { findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
  },
}));

jest.mock('./NotificationService', () => ({
  NotificationService: jest.fn().mockImplementation(() => ({
    sendJoinRejectedNotification: jest.fn(),
    sendCheckInNotification: jest.fn(),
    sendCheckOutNotification: jest.fn(),
  })),
}));

describe('TaskService irregular job flow', () => {
  const service = new TaskService();
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects a pending join request', async () => {
    prisma.taskEmployee.update.mockResolvedValue({ id: 4, accountId: 2, taskId: 1, status: 'REJECTED' });
    prisma.taskEmployee.findUnique.mockResolvedValue({ id: 4, taskId: 1, status: 'PENDING' });
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      createdBy: 1,
      teamId: 1,
      team: { teamMembers: [] },
    });
    await expect(
      service.rejectJoinRequest(4, { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] }),
    ).resolves.toMatchObject({ status: 'REJECTED' });
  });

  it('blocks rejecting an already approved join request', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({ id: 4, taskId: 1, status: 'APPROVED' });
    await expect(
      service.rejectJoinRequest(4, { accountId: 1, email: 'a@x.com', roles: ['ADMIN'] }),
    ).rejects.toBeInstanceOf(I18nHttpException);
    expect(prisma.taskEmployee.update).not.toHaveBeenCalled();
  });

  it('lets a worker cancel only their own pending request', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({ id: 4, accountId: 9, status: 'PENDING' });
    await expect(service.cancelJoinRequest(4, 2)).rejects.toBeInstanceOf(I18nHttpException);
    expect(prisma.taskEmployee.delete).not.toHaveBeenCalled();
  });

  it('cancels a pending request owned by the worker', async () => {
    prisma.taskEmployee.findUnique.mockResolvedValue({ id: 4, accountId: 2, status: 'PENDING' });
    prisma.taskEmployee.delete.mockResolvedValue({});
    await service.cancelJoinRequest(4, 2);
    expect(prisma.taskEmployee.delete).toHaveBeenCalledWith({ where: { id: 4 } });
  });

  it('blocks check-in until the worker is approved', async () => {
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        taskEmployee: {
          findUnique: jest.fn().mockResolvedValue({ id: 4, accountId: 2, status: 'PENDING', joinedAt: null }),
          update: jest.fn(),
        },
      };
      return cb(tx);
    });
    await expect(service.checkIn(4, 2)).rejects.toBeInstanceOf(I18nHttpException);
  });

  it('marks a task complete for an admin', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      team: { teamMembers: [] },
    });
    prisma.task.update.mockResolvedValue({ id: 1, status: 'COMPLETED' });
    await expect(service.completeTask(1, 7, ['ADMIN'])).resolves.toMatchObject({ status: 'COMPLETED' });
  });

  it('blocks complete for a worker who is not a team leader', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 1,
      team: { teamMembers: [{ accountId: 2, role: 'MEMBER' }] },
    });
    await expect(service.completeTask(1, 2, ['WORKER'])).rejects.toBeInstanceOf(I18nHttpException);
    expect(prisma.task.update).not.toHaveBeenCalled();
  });
});
