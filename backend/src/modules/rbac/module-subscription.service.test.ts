import { ModuleSubscriptionService } from './module-subscription.service';

jest.mock('../../config/prisma', () => ({
  workschdPrisma: {
    account: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    accountRole: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  },
}));

describe('ModuleSubscriptionService', () => {
  const identity = {
    user: { findUnique: jest.fn(), findFirst: jest.fn() },
    moduleLink: { findMany: jest.fn(), findUnique: jest.fn(), create: jest.fn(), deleteMany: jest.fn() },
  };
  const rbac = { subjectRole: { deleteMany: jest.fn() } };
  const assignment = { assignDefaultWorkschdViewer: jest.fn() };
  const service = new ModuleSubscriptionService(identity as any, rbac as any, assignment as any);

  beforeEach(() => jest.clearAllMocks());

  it('enables a module subscription for an existing identity user', async () => {
    identity.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.c', displayName: 'A' });
    identity.moduleLink.findUnique.mockResolvedValue(null);
    identity.moduleLink.create.mockResolvedValue({});
    identity.moduleLink.findMany.mockResolvedValue([{ module: 'aviation' }]);

    const result = await service.setSubscription('u1', 'aviation', true);

    expect(identity.moduleLink.create).toHaveBeenCalledWith({
      data: { userId: 'u1', module: 'aviation', subjectId: 'u1' },
    });
    expect(result.modules).toEqual(['aviation']);
  });

  it('creates a USER workschd role when enabling the module', async () => {
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    identity.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.c', displayName: 'A' });
    identity.moduleLink.findUnique.mockResolvedValue(null);
    identity.moduleLink.create.mockResolvedValue({});
    identity.moduleLink.findMany.mockResolvedValue([{ module: 'workschd' }]);
    workschdPrisma.account.findFirst.mockResolvedValue(null);
    workschdPrisma.account.create.mockResolvedValue({ accountId: 12 });

    await service.setSubscription('u1', 'workschd', true);

    expect(workschdPrisma.account.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        accountRoles: { create: [{ roleType: 'USER' }] },
      }),
    }));
  });

  it('disables a module subscription and removes module roles', async () => {
    identity.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.c', displayName: 'A' });
    identity.moduleLink.findMany.mockResolvedValue([]);

    await service.setSubscription('u1', 'workschd', false);

    expect(identity.moduleLink.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1', module: 'workschd' } });
    expect(rbac.subjectRole.deleteMany).toHaveBeenCalledWith({ where: { subjectId: 'u1', module: 'workschd' } });
  });
});
