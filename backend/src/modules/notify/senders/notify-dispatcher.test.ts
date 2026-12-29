import { dispatchDigest } from './notify-dispatcher';

jest.mock('../../../config/prisma', () => ({
  commonPrisma: {
    notifyChannel: { findMany: jest.fn() },
  },
}));

const findMany = jest.requireMock('../../../config/prisma').commonPrisma.notifyChannel.findMany;

jest.mock('../../workschd/services/notification/EmailProvider', () => ({
  EmailProvider: jest.fn().mockImplementation(() => ({ sendEmail: jest.fn().mockResolvedValue(true) })),
}));

jest.mock('./slack-sender', () => ({ sendSlack: jest.fn().mockResolvedValue(true) }));
jest.mock('./telegram-sender', () => ({ sendTelegram: jest.fn().mockResolvedValue(true) }));
jest.mock('../dart-officer/dart-officer-message', () => ({ buildDigestHtml: (t: string) => t }));

describe('dispatchDigest', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('queries only digest channels', async () => {
    findMany.mockResolvedValue([]);
    await dispatchDigest('line1\ndetail');
    expect(findMany).toHaveBeenCalledWith({
      where: {
        channel: { in: ['EMAIL', 'SLACK', 'TELEGRAM'] },
        enabled: true,
        verifiedAt: { not: null },
        target: { not: null },
      },
    });
  });
});