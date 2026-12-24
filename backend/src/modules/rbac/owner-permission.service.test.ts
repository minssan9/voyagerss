jest.mock('../../config/prisma', () => ({
  workschdPrisma: {
    accountRole: { findMany: jest.fn(), create: jest.fn(), deleteMany: jest.fn() },
  },
}));

import { OwnerPermissionService } from './owner-permission.service';

describe('OwnerPermissionService', () => {
  const rbac = {
    subjectRole: { findMany: jest.fn(), findFirst: jest.fn(), deleteMany: jest.fn(), create: jest.fn() },
    role: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn() },
    $transaction: jest.fn(),
  };
  rbac.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(rbac));
  const identity = {
    user: { findUnique: jest.fn() },
    moduleLink: { findUnique: jest.fn() },
  };
  const subscriptions = {
    listForUser: jest.fn(),
    setSubscription: jest.fn(),
  };
  const service = new OwnerPermissionService(rbac as any, identity as any, subscriptions as any);

  beforeEach(() => {
    jest.clearAllMocks();
    rbac.subjectRole.findFirst.mockResolvedValue(null);
  });

  it('uses stored owner permissions when present', async () => {
    rbac.subjectRole.findMany.mockResolvedValue([{ role: { code: 'workschd_tasks' } }]);
    const perms = await service.resolveForUser({
      userId: 'u1',
      pageCodes: [],
      subscriptions: ['workschd'],
      isSuperAdmin: false,
    });
    expect(perms).toEqual(['workschd_tasks']);
  });

  it('falls back to computed permissions when none are stored', async () => {
    rbac.subjectRole.findMany.mockResolvedValue([]);
    const perms = await service.resolveForUser({
      userId: 'u1',
      pageCodes: [],
      subscriptions: ['workschd'],
      accountRoles: ['USER'],
      isSuperAdmin: false,
    });
    expect(perms).toContain('workschd_tasks');
    expect(perms).not.toContain('workschd_tasks_admin');
  });

  it('keeps a leader task-admin display after unrelated permissions are stored', async () => {
    rbac.subjectRole.findMany.mockResolvedValue([{ role: { code: 'workschd_tasks' } }]);
    const perms = await service.resolveForUser({
      userId: 'u1',
      pageCodes: [],
      subscriptions: ['workschd'],
      accountRoles: ['TEAM_LEADER'],
      isSuperAdmin: false,
    });
    expect(perms).toContain('workschd_tasks');
    expect(perms).toContain('workschd_tasks_admin');
  });

  it('does not store a leader default workschd_tasks_admin when another permission is saved', async () => {
    identity.user.findUnique.mockResolvedValue({ id: 'u1' });
    rbac.role.findUnique.mockResolvedValue({ id: 1 });
    rbac.role.findMany.mockResolvedValue([
      { id: 2, code: 'workschd_tasks' },
      { id: 3, code: 'workschd_funeral' },
      { id: 9, code: 'workschd_tasks_admin' },
    ]);
    rbac.subjectRole.findMany.mockResolvedValue([{ role: { code: 'TEAM_LEADER' } }]);
    subscriptions.listForUser.mockResolvedValue({ modules: ['workschd'], available: [] });
    identity.moduleLink.findUnique.mockResolvedValue({ subjectId: '1' });
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    workschdPrisma.accountRole.findMany.mockResolvedValue([{ roleType: 'TEAM_LEADER' }]);

    await service.setPermissions('u1', ['workschd_tasks', 'workschd_funeral', 'workschd_tasks_admin']);

    const storedRoleIds = rbac.subjectRole.create.mock.calls.map((call: any[]) => call[0].data.roleId);
    expect(storedRoleIds).toContain(2);
    expect(storedRoleIds).not.toContain(9);
  });

  it('does not add ADMIN when saving a team leader permission set', async () => {
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    identity.user.findUnique.mockResolvedValue({ id: 'u1' });
    rbac.role.findUnique.mockResolvedValue({ id: 1 });
    rbac.role.findMany.mockResolvedValue([{ id: 9, code: 'workschd_tasks_admin' }]);
    rbac.subjectRole.findMany.mockResolvedValue([]);
    subscriptions.listForUser.mockResolvedValue({ modules: ['workschd'], available: [] });
    identity.moduleLink.findUnique.mockResolvedValue({ subjectId: '1' });
    workschdPrisma.accountRole.findMany.mockResolvedValue([{ roleType: 'TEAM_LEADER' }]);

    await service.setPermissions('u1', ['workschd_tasks', 'workschd_tasks_admin']);

    expect(workschdPrisma.accountRole.create).not.toHaveBeenCalled();
  });

  it('removes a leftover ADMIN role when a stored workschd_tasks_admin grant is turned off', async () => {
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    identity.user.findUnique.mockResolvedValue({ id: 'u1' });
    rbac.role.findUnique.mockResolvedValue({ id: 1 });
    rbac.role.findMany.mockResolvedValue([{ id: 8, code: 'workschd_tasks' }]);
    rbac.subjectRole.findMany.mockResolvedValue([{ role: { code: 'workschd_tasks_admin' } }]);
    subscriptions.listForUser.mockResolvedValue({ modules: ['workschd'], available: [] });
    identity.moduleLink.findUnique.mockResolvedValue({ subjectId: '1' });
    workschdPrisma.accountRole.findMany.mockResolvedValue([{ roleType: 'TEAM_LEADER' }, { roleType: 'ADMIN' }]);

    await service.setPermissions('u1', ['workschd_tasks']);

    expect(workschdPrisma.accountRole.deleteMany).toHaveBeenCalledWith({
      where: { accountId: 1, roleType: 'ADMIN' },
    });
  });

  it('keeps an ADMIN role granted outside the permissions page when permissions are saved', async () => {
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    identity.user.findUnique.mockResolvedValue({ id: 'u1' });
    rbac.role.findUnique.mockResolvedValue({ id: 1 });
    rbac.role.findMany.mockResolvedValue([{ id: 8, code: 'workschd_tasks' }]);
    rbac.subjectRole.findMany.mockResolvedValue([]);
    subscriptions.listForUser.mockResolvedValue({ modules: ['workschd'], available: [] });
    identity.moduleLink.findUnique.mockResolvedValue({ subjectId: '1' });
    workschdPrisma.accountRole.findMany.mockResolvedValue([{ roleType: 'TEAM_LEADER' }, { roleType: 'ADMIN' }]);

    await service.setPermissions('u1', ['workschd_tasks']);

    expect(workschdPrisma.accountRole.deleteMany).not.toHaveBeenCalled();
  });

  it('rewrites stored permissions inside one transaction', async () => {
    identity.user.findUnique.mockResolvedValue({ id: 'u1' });
    rbac.role.findUnique.mockResolvedValue({ id: 1 });
    rbac.role.findMany.mockResolvedValue([{ id: 8, code: 'workschd_tasks' }]);
    rbac.subjectRole.findMany.mockResolvedValue([]);
    subscriptions.listForUser.mockResolvedValue({ modules: ['workschd'], available: [] });
    identity.moduleLink.findUnique.mockResolvedValue(null);
    rbac.subjectRole.create.mockImplementationOnce(async () => {
      expect(rbac.$transaction).toHaveBeenCalledTimes(1);
      expect(rbac.subjectRole.deleteMany).toHaveBeenCalledTimes(1);
    });

    await service.setPermissions('u1', ['workschd_tasks']);

    expect(rbac.subjectRole.create).toHaveBeenCalledWith({
      data: { module: 'owner', subjectId: 'u1', roleId: 8 },
    });
  });

  it('stores workschd_tasks_admin when a member is granted it explicitly', async () => {
    identity.user.findUnique.mockResolvedValue({ id: 'u1' });
    rbac.role.findUnique.mockResolvedValue({ id: 1 });
    rbac.role.findMany.mockResolvedValue([
      { id: 2, code: 'workschd_tasks' },
      { id: 9, code: 'workschd_tasks_admin' },
    ]);
    rbac.subjectRole.findMany.mockResolvedValue([]);
    subscriptions.listForUser.mockResolvedValue({ modules: ['workschd'], available: [] });
    identity.moduleLink.findUnique.mockResolvedValue({ subjectId: '2' });
    const { workschdPrisma } = jest.requireMock('../../config/prisma');
    workschdPrisma.accountRole.findMany.mockResolvedValue([{ roleType: 'MEMBER' }]);

    await service.setPermissions('u1', ['workschd_tasks', 'workschd_tasks_admin']);

    const storedRoleIds = rbac.subjectRole.create.mock.calls.map((call: any[]) => call[0].data.roleId);
    expect(storedRoleIds).toContain(9);
  });
});
