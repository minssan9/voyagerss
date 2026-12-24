import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { RbacPrismaService } from '../../prisma/rbac-prisma.service';
import { workschdPrisma } from '../../config/prisma';
import { IdentityPrismaService } from '../identity/identity-prisma.service';
import { ModuleSubscriptionService } from './module-subscription.service';
import {
  OWNER_PERMISSIONS,
  OwnerPermission,
  ownerPermissionsFor,
} from './permissions/owner-permissions';

export const OWNER_PERMISSION_MODULE = 'owner';

const ALL_OWNER_PERMISSIONS = Object.values(OWNER_PERMISSIONS);

function isOwnerPermission(value: string): value is OwnerPermission {
  return (ALL_OWNER_PERMISSIONS as string[]).includes(value);
}

@Injectable()
export class OwnerPermissionService {
  constructor(
    private readonly rbac: RbacPrismaService,
    private readonly identity: IdentityPrismaService,
    private readonly subscriptions: ModuleSubscriptionService,
  ) {}

  async listStored(userId: string): Promise<OwnerPermission[]> {
    const rows = await this.rbac.subjectRole.findMany({
      where: { module: OWNER_PERMISSION_MODULE, subjectId: userId },
      include: { role: true },
    });
    return rows.map((row) => row.role.code).filter(isOwnerPermission);
  }

  async resolveForUser(input: {
    userId: string;
    pageCodes: readonly string[];
    subscriptions: readonly string[];
    accountRoles?: readonly string[];
    rbacRoles?: readonly string[];
    isSuperAdmin: boolean;
  }): Promise<OwnerPermission[]> {
    if (input.isSuperAdmin) {
      return ownerPermissionsFor({ ...input, isSuperAdmin: true });
    }

    const stored = await this.listStored(input.userId);
    const base = stored.length
      ? stored
      : ownerPermissionsFor(input);

    const subscribed = input.subscriptions.includes('workschd');
    return base.filter((code) => {
      if (code === OWNER_PERMISSIONS.platform_subscription || code === OWNER_PERMISSIONS.platform_user_permission) return false;
      if (code.startsWith('workschd_') || code === OWNER_PERMISSIONS.platform_workschd) {
        return subscribed;
      }
      return true;
    });
  }

  async describeUser(userId: string) {
    const user = await this.identity.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Identity user not found');

    const listed = await this.subscriptions.listForUser(userId);
    const subjectRoles = await this.rbac.subjectRole.findMany({
      where: { subjectId: userId },
      include: { role: true },
    });
    const isSuperAdmin = subjectRoles.some((row) => row.role.code === 'SUPER_ADMIN');
    const stored = await this.listStored(userId);
    const computed = ownerPermissionsFor({
      pageCodes: [],
      subscriptions: listed.modules,
      rbacRoles: subjectRoles.map((row) => row.role.code),
      isSuperAdmin,
    });

    return {
      userId,
      email: user.email,
      modules: listed.modules,
      available: listed.available,
      permissions: stored.length ? stored : computed,
      stored: stored.length > 0,
      availablePermissions: ALL_OWNER_PERMISSIONS,
    };
  }

  async setPermissions(userId: string, permissions: string[]) {
    const user = await this.identity.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Identity user not found');

    const unique = [...new Set(permissions)];
    for (const code of unique) {
      if (!isOwnerPermission(code)) {
        throw new BadRequestException(`Unknown permission: ${code}`);
      }
      if (code === OWNER_PERMISSIONS.platform_subscription) {
        throw new BadRequestException('platform_subscription is super-admin only');
      }
    }

    await this.ensureRoles();

    const wantsWorkschd = unique.some(
      (code) => code.startsWith('workschd_') || code === OWNER_PERMISSIONS.platform_workschd,
    );
    if (wantsWorkschd) {
      await this.subscriptions.setSubscription(userId, 'workschd', true);
    }

    await this.rbac.subjectRole.deleteMany({
      where: { module: OWNER_PERMISSION_MODULE, subjectId: userId },
    });

    const roles = await this.rbac.role.findMany({
      where: { code: { in: unique } },
    });
    const roleByCode = new Map(roles.map((role) => [role.code, role.id]));
    for (const code of unique) {
      const roleId = roleByCode.get(code);
      if (!roleId) continue;
      await this.rbac.subjectRole.create({
        data: { module: OWNER_PERMISSION_MODULE, subjectId: userId, roleId },
      });
    }

    await this.syncWorkschdAdminRole(userId, unique.includes(OWNER_PERMISSIONS.workschd_tasks_admin));

    return this.describeUser(userId);
  }

  private async ensureRoles() {
    for (const code of ALL_OWNER_PERMISSIONS) {
      const existing = await this.rbac.role.findUnique({ where: { code } });
      if (existing) continue;
      await this.rbac.role.create({
        data: { code, name: code, isSystem: true },
      });
    }
  }

  private async syncWorkschdAdminRole(userId: string, enabled: boolean) {
    if (enabled) return;
    const link = await this.identity.moduleLink.findUnique({
      where: { userId_module: { userId, module: 'workschd' } },
    });
    if (!link) return;
    const accountId = Number(link.subjectId);
    if (!Number.isFinite(accountId)) return;
    const roles = await workschdPrisma.accountRole.findMany({ where: { accountId } });
    if (!roles.some((role) => role.roleType === 'ADMIN')) return;
    if (!roles.some((role) => role.roleType !== 'ADMIN')) return;
    await workschdPrisma.accountRole.deleteMany({ where: { accountId, roleType: 'ADMIN' } });
  }
}
