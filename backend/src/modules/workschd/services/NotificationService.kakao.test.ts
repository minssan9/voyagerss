import { NotificationService } from './NotificationService';

const sendKakaoNotification = jest.fn().mockResolvedValue(true);
const sendEmail = jest.fn().mockResolvedValue(true);
const configGet = jest.fn();

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    account: { findUnique: jest.fn() },
    task: { findUnique: jest.fn() },
    notification: { create: jest.fn(), update: jest.fn() },
  },
}));

jest.mock('./notification/SolapiProvider', () => ({
  SolapiProvider: jest.fn().mockImplementation(() => ({ sendKakaoNotification })),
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
  configService: { get: (...args: unknown[]) => configGet(...args) },
}));

const sendWorkAlert = jest.fn().mockResolvedValue(false);

jest.mock('../../notify/senders/work-alert-sender', () => ({
  sendWorkAlert: (...args: unknown[]) => sendWorkAlert(...args),
}));

async function flushAsyncNotifications() {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
}

describe('NotificationService Kakao switch', () => {
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;
  const service = new NotificationService();
  const account = { accountId: 2, email: 'worker@example.com', phone: '01012345678' };
  const task = {
    id: 1,
    title: 'Job',
    startDateTime: '2026-12-20T08:00:00.000Z',
    shop: { name: 'Shop' },
    currentWorkerCount: 1,
    workerCount: 1,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.account.findUnique.mockResolvedValue(account);
    prisma.task.findUnique.mockResolvedValue(task);
    prisma.notification.create.mockResolvedValue({ id: 50, createdAt: new Date() });
    prisma.notification.update.mockResolvedValue({});
  });

  it('skips Kakao and still sends email when the switch is off', async () => {
    configGet.mockImplementation((key: string, fallback?: string) =>
      key === 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED' ? 'false' : fallback,
    );

    await service.sendJoinApprovedNotification(2, 1);
    await flushAsyncNotifications();

    expect(sendKakaoNotification).not.toHaveBeenCalled();
    expect(sendEmail).toHaveBeenCalled();
  });

  it('sends Kakao when the switch is on', async () => {
    configGet.mockImplementation((key: string, fallback?: string) =>
      key === 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED' ? 'true' : fallback,
    );

    await service.sendJoinApprovedNotification(2, 1);
    await flushAsyncNotifications();

    expect(sendKakaoNotification).toHaveBeenCalled();
    expect(sendEmail).toHaveBeenCalled();
  });
});
