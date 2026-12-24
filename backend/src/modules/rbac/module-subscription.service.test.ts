import { ModuleSubscriptionService } from './module-subscription.service';
import { RbacAssignmentService } from './rbac-assignment.service';

jest.mock('../../config/prisma', () => ({
  workschdPrisma: {
    account: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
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
    moduleLink: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  identity.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(identity));
  const roleCodes: Record<number, string> = { 1: 'VIEWER', 2: 'TEAM_LEADER', 3: 'ADMIN' };
  type Row = { module: string; subjectId: string; roleId: number };
  let rows: Row[] = [];
  const match = (where: Partial<Row>) => (row: Row) =>
    Object.entries(where).every(([key, value]) => row[key as keyof Row] === value);
  const rbac = {
    role: { findUnique: jest.fn(async () => ({ id: 1 })) },
    subjectRole: {
      findMany: jest.fn(async ({ where }) => rows.filter(match(where))),
      findFirst: jest.fn(async ({ where }) => rows.find(match(where)) ?? null),
      create: jest.fn(async ({ data }) => rows.push(data)),
      createMany: jest.fn(async ({ data }) => {
        rows.push(...data.filter((row: Row) => !rows.some(match(row))));
      }),
      deleteMany: jest.fn(async ({ where }) => {
        rows = rows.filter((row) => !match(where)(row));
      }),
    },
  };
  const assignment = new RbacAssignmentService(rbac as any);
  const service = new ModuleSubscriptionService(identity as any, assignment);
  const rolesOf = (subjectId: string, module = 'workschd') =>
    rows.filter(match({ subjectId, module })).map((row) => roleCodes[row.roleId]).sort();

  beforeEach(() => {
    jest.clearAllMocks();
    rows = [];
    identity.moduleLink.findUnique.mockReset();
  });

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

  const toggle = async (module: string) => {
    identity.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.c', displayName: 'A' });
    identity.moduleLink.findMany.mockResolvedValue([]);
    identity.moduleLink.findUnique.mockResolvedValue(null);
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    workschdPrisma.account.findFirst.mockResolvedValue({ accountId: 1 });
    workschdPrisma.accountRole.findMany.mockResolvedValue([{ roleType: 'OWNER' }]);

    await service.setSubscription('u1', module, false);
    const whileOff = rolesOf('u1', module);
    await service.setSubscription('u1', module, true);
    return whileOff;
  };

  it.each([
    ['workschd', 2, 'TEAM_LEADER'],
    ['workschd', 3, 'ADMIN'],
    ['aviation', 3, 'ADMIN'],
  ])('keeps the %s role across off and on, without granting it while off', async (module, roleId, code) => {
    rows = [{ module, subjectId: 'u1', roleId }];

    expect(await toggle(module)).toEqual([]);
    expect(rolesOf('u1', module)).toEqual([code]);
    expect(rolesOf('off:u1', module)).toEqual([]);
  });

  it('gives VIEWER only to a user without a workschd role', async () => {
    await assignment.assignDefaultWorkschdViewer('u1');
    expect(rolesOf('u1')).toEqual(['VIEWER']);

    rows = [{ module: 'workschd', subjectId: 'u2', roleId: 2 }];
    await assignment.assignDefaultWorkschdViewer('u2');
    expect(rolesOf('u2')).toEqual(['TEAM_LEADER']);
  });

  it('restores parked roles when sign-in relinks the account', async () => {
    rows = [{ module: 'workschd', subjectId: 'off:u1', roleId: 2 }];
    await assignment.assignDefaultWorkschdViewer('u1');
    expect(rolesOf('u1')).toEqual(['TEAM_LEADER']);
  });

  it('adds no account role to an account that already has one', async () => {
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    await toggle('workschd');
    expect(workschdPrisma.accountRole.create).not.toHaveBeenCalled();
  });

  it('reuses the parked workschd account when the email no longer matches', async () => {
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    identity.user.findUnique.mockResolvedValue({ id: 'u1', email: 'gone@b.c', displayName: 'A' });
    identity.moduleLink.findMany.mockResolvedValue([{ module: 'workschd' }]);
    identity.moduleLink.findUnique.mockImplementation(async ({ where }) => {
      if (where.userId_module.module === 'off:workschd') return { subjectId: '7' };
      return null;
    });
    identity.moduleLink.create.mockResolvedValue({});
    workschdPrisma.account.findUnique.mockResolvedValue({ accountId: 7 });
    workschdPrisma.account.findFirst.mockResolvedValue(null);

    await service.setSubscription('u1', 'workschd', true);

    expect(workschdPrisma.account.create).not.toHaveBeenCalled();
    expect(identity.moduleLink.create).toHaveBeenCalledWith({
      data: { userId: 'u1', module: 'workschd', subjectId: '7' },
    });
    expect(identity.moduleLink.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1', module: 'off:workschd' },
    });
    expect(identity.$transaction).toHaveBeenCalledTimes(1);
  });

  it('keeps the parked link when relinking fails', async () => {
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    identity.user.findUnique.mockResolvedValue({ id: 'u1', email: 'gone@b.c', displayName: 'A' });
    identity.moduleLink.findUnique.mockImplementation(async ({ where }) => {
      if (where.userId_module.module === 'off:workschd') return { subjectId: '7' };
      return null;
    });
    workschdPrisma.account.findUnique.mockResolvedValue({ accountId: 7 });
    identity.$transaction.mockRejectedValueOnce(new Error('db down'));

    await expect(service.setSubscription('u1', 'workschd', true)).rejects.toThrow('db down');

    expect(identity.moduleLink.deleteMany).not.toHaveBeenCalled();
  });

  it('parks the workschd link in the same transaction as the unlink', async () => {
    identity.user.findUnique.mockResolvedValue({ id: 'u1', email: 'a@b.c', displayName: 'A' });
    identity.moduleLink.findMany.mockResolvedValue([]);
    identity.moduleLink.findUnique.mockResolvedValue({ subjectId: '7' });
    identity.moduleLink.create.mockResolvedValue({});

    await service.setSubscription('u1', 'workschd', false);

    expect(identity.$transaction).toHaveBeenCalledTimes(1);
    expect(identity.moduleLink.create).toHaveBeenCalledWith({
      data: { userId: 'u1', module: 'off:workschd', subjectId: '7' },
    });
  });
});
