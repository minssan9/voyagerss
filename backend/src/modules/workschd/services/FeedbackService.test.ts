import { FeedbackService } from './FeedbackService';

jest.mock('../../../config/prisma', () => ({
  commonPrisma: {
    feedback: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  },
  workschdPrisma: {
    account: {
      findMany: jest.fn(),
    },
  },
}));

jest.mock('../../../config/config-service', () => ({
  configService: { get: () => '' },
}));

jest.mock('axios', () => ({ post: jest.fn() }));

import { commonPrisma, workschdPrisma } from '../../../config/prisma';

describe('FeedbackService.findAll', () => {
  const svc = new FeedbackService();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('batch-attaches account details from workschd', async () => {
    (commonPrisma.feedback.findMany as jest.Mock).mockResolvedValue([
      {
        id: 1,
        accountId: 10,
        type: 'BUG',
        title: 't',
        content: 'c',
        pageUrl: null,
        status: 'OPEN',
        fileName: null,
        fileMime: null,
        linearIssueId: null,
        linearIssueUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    (commonPrisma.feedback.count as jest.Mock).mockResolvedValue(1);
    (workschdPrisma.account.findMany as jest.Mock).mockResolvedValue([
      { accountId: 10, username: 'alice', email: 'a@test.com' },
    ]);

    const result = await svc.findAll({ page: 1, pageSize: 20 });

    expect(workschdPrisma.account.findMany).toHaveBeenCalledWith({
      where: { accountId: { in: [10] } },
      select: { accountId: true, username: true, email: true },
    });
    expect(result.items[0].account).toEqual({ accountId: 10, username: 'alice', email: 'a@test.com' });
  });
});