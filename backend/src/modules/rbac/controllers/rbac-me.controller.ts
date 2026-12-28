import { Controller, Get, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../workschd/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../../workschd/decorators/user.decorator';
import { RbacService } from '../rbac.service';
import { IdentityPrismaService } from '../../identity/identity-prisma.service';
import { OwnerPermissionService } from '../owner-permission.service';
import { workschdPrisma } from '../../../config/prisma';

@Controller('rbac')
export class RbacMeController {
  constructor(
    private readonly rbacService: RbacService,
    private readonly identity: IdentityPrismaService,
    private readonly ownerPermissions: OwnerPermissionService,
  ) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@CurrentUser() user: AuthUser) {
    const userId = user.identityUserId;
    if (!userId) {
      throw new UnauthorizedException('Identity user id required');
    }

    const profile = await this.rbacService.getMeProfile(userId);
    const links = await this.identity.moduleLink.findMany({ where: { userId } });
    const subscriptions = [...new Set(links.map((link) => link.module))].filter(
      (module) => module === 'platform' || module === 'ALL' || ['workschd', 'aviation', 'aipr', 'vision'].includes(module),
    );

    let accountRoles: string[] = user.roles ?? [];
    const workschdLink = links.find((link) => link.module === 'workschd');
    if (workschdLink) {
      const account = await workschdPrisma.account.findUnique({
        where: { accountId: Number(workschdLink.subjectId) },
        include: { accountRoles: true },
      });
      if (account) {
        accountRoles = account.accountRoles.map((role) => role.roleType);
      }
    }

    const permissions = await this.ownerPermissions.resolveForUser({
      userId,
      pageCodes: profile.pages.map((page) => page.code),
      subscriptions,
      accountRoles,
      rbacRoles: profile.roles.map((role) => role.code),
      isSuperAdmin: profile.isSuperAdmin,
    });

    const modules = profile.isSuperAdmin
      ? ['workschd', 'aviation', 'aipr', 'vision']
      : subscriptions.filter((module) => module !== 'platform' && module !== 'ALL');

    return {
      result: 'SUCCESS' as const,
      data: {
        ...profile,
        modules,
        subscriptions,
        permissions,
      },
    };
  }
}
