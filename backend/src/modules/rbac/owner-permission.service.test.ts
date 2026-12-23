import { OwnerPermissionService } from './owner-permission.service';

describe('OwnerPermissionService', () => {
  const rbac = {
    subjectRole: { findMany: jest.fn(), deleteMany: jest.fn(), create: jest.fn() },
    role: { findUnique: jest.fn(), findMany: jest.fn(), create: jest.fn() },
  };
  const identity = {
    user: { findUnique: jest.fn() },
    moduleLink: { findUnique: jest.fn() },
  };
  const subscriptions = {
    listForUser: jest.fn(),
    setSubscription: jest.fn(),
  };
  const service = new OwnerPermissionService(rbac as any, identity as any, subscriptions as any);

  beforeEach(() => jest.clearAllMocks());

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
});
