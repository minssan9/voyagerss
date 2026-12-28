import { ForbiddenException } from '@nestjs/common';
import { SuperAdminGuard } from './super-admin.guard';
import { RbacService } from '../rbac.service';

describe('SuperAdminGuard', () => {
  const rbac = { isSuperAdmin: jest.fn() } as unknown as RbacService;
  const guard = new SuperAdminGuard(rbac);

  function ctx(user: unknown) {
    return {
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as any;
  }

  it('allows SUPER_ADMIN', async () => {
    (rbac.isSuperAdmin as jest.Mock).mockResolvedValue(true);
    await expect(guard.canActivate(ctx({ identityUserId: 'u1' }))).resolves.toBe(true);
  });

  it('denies ADMIN who is not SUPER_ADMIN', async () => {
    (rbac.isSuperAdmin as jest.Mock).mockResolvedValue(false);
    await expect(guard.canActivate(ctx({ identityUserId: 'admin-1' }))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
