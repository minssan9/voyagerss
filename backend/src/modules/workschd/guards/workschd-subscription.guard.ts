import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { IdentityPrismaService } from '../../identity/identity-prisma.service';
import { RbacService } from '../../rbac/rbac.service';

@Injectable()
export class WorkschdSubscriptionGuard implements CanActivate {
  constructor(
    private readonly identity: IdentityPrismaService,
    private readonly rbac: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const user = req.user as { identityUserId?: string; accountId?: number } | undefined;
    if (!user) throw new UnauthorizedException('Authentication required');

    if (user.identityUserId && (await this.rbac.isSuperAdmin(user.identityUserId))) {
      return true;
    }

    if (user.identityUserId) {
      const link = await this.identity.moduleLink.findUnique({
        where: { userId_module: { userId: user.identityUserId, module: 'workschd' } },
      });
      if (link) return true;
      throw new ForbiddenException('workschd subscription required');
    }

    if (user.accountId != null) return true;
    throw new ForbiddenException('workschd subscription required');
  }
}
