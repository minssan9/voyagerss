import { NotificationService } from './NotificationService';
import { workschdTaskNotifyPath } from '../utils/workschd-task-notify-url';

const sendWorkAlert = jest.fn();
const sendEmail = jest.fn().mockResolvedValue(true);

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    account: { findUnique: jest.fn() },
    task: { findUnique: jest.fn() },
    notification: { create: jest.fn(), update: jest.fn() },
  },
}));

jest.mock('./notification/SolapiProvider', () => ({
  SolapiProvider: jest.fn().mockImplementation(() => ({ sendKakaoNotification: jest.fn() })),
}));

jest.mock('./notification/EmailProvider', () => ({
  EmailProvider: jest.fn().mockImplementation(() => ({
    sendEmail,
    createEmailTemplate: jest.fn().mockReturnValue('<p>mail</p>'),
  })),
}));

jest.mock('./WebSocketService', () => ({
  webSocketService: { sendNotificationToUser: jest.fn() },
}));

jest.mock('../../../config/config-service', () => ({
  configService: {
    get: (key: string, fallback?: string) => (key === 'FRONTEND_URL' ? 'https://app.test' : fallback),
  },
}));

jest.mock('../../notify/senders/work-alert-sender', () => ({
  sendWorkAlert: (...args: unknown[]) => sendWorkAlert(...args),
}));

async function flushAsyncNotifications() {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
}

describe('NotificationService work alerts', () => {
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;
  const service = new NotificationService();
  const account = { accountId: 2, email: 'worker@example.com', phone: null };
  const task = {
    id: 1,
    title: 'Job',
    startDateTime: '2026-12-20T08:00:00.000Z',
    endDateTime: '2026-12-20T18:00:00.000Z',
    shop: { name: 'Shop' },
    currentWorkerCount: 1,
    workerCount: 1,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    sendWorkAlert.mockResolvedValue(false);
    prisma.task.findUnique.mockResolvedValue(task);
    prisma.notification.create.mockResolvedValue({ id: 50, createdAt: new Date() });
    prisma.notification.update.mockResolvedValue({});
  });

  it('still sends email when work alert path errors', async () => {
    sendWorkAlert.mockRejectedValueOnce(new Error('notify_channel missing'));
    prisma.account.findUnique.mockResolvedValue(account);
    await service.sendJoinApprovedNotification(2, 1);
    await flushAsyncNotifications();
    expect(sendEmail).toHaveBeenCalled();
    expect(prisma.notification.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'SENT' }) }),
    );
  });

  it('uses mobile paths per notification type', () => {
    expect(workschdTaskNotifyPath('JOIN_REQUEST', 9)).toContain('/workschd/admin/tasks/mobile?taskId=9');
    expect(workschdTaskNotifyPath('TASK_CREATED', 9)).toBe('/workschd/m/tasks?taskId=9');
  });
});