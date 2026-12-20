import { ForbiddenException } from '@nestjs/common';
import { WorkschdSubscriptionGuard } from './workschd-subscription.guard';

describe('WorkschdSubscriptionGuard', () => {
  const identity = { moduleLink: { findUnique: jest.fn() } };
  const rbac = { isSuperAdmin: jest.fn() };
  const guard = new WorkschdSubscriptionGuard(identity as any, rbac as any);

  function ctx(user: unknown) {
    return { switchToHttp: () => ({ getRequest: () => ({ user }) }) } as any;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    rbac.isSuperAdmin.mockResolvedValue(false);
  });

  it('allows a subscribed identity user', async () => {
    identity.moduleLink.findUnique.mockResolvedValue({ subjectId: '9' });
    await expect(guard.canActivate(ctx({ identityUserId: 'u1' }))).resolves.toBe(true);
  });

  it('denies an unsubscribed identity user', async () => {
    identity.moduleLink.findUnique.mockResolvedValue(null);
    await expect(guard.canActivate(ctx({ identityUserId: 'u2' }))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows SUPER_ADMIN without a workschd link', async () => {
    rbac.isSuperAdmin.mockResolvedValue(true);
    await expect(guard.canActivate(ctx({ identityUserId: 'root' }))).resolves.toBe(true);
    expect(identity.moduleLink.findUnique).not.toHaveBeenCalled();
  });
});
