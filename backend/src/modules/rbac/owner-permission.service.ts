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

/** Stored when a default workschd_tasks_admin display is turned off. Not an owner permission. */
export const TASKS_ADMIN_OFF = 'workschd_tasks_admin_off';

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
    const revoked = await this.hasTasksAdminRevoked(input.userId);
    const computed = ownerPermissionsFor(input);
    const base = this.withTasksAdminDisplay(stored.length ? stored : computed, computed, stored, revoked);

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
    const revoked = await this.hasTasksAdminRevoked(userId);
    const accountRoles = await this.accountRolesFor(userId);
    const computed = ownerPermissionsFor({
      pageCodes: [],
      subscriptions: listed.modules,
      accountRoles,
      rbacRoles: subjectRoles.map((row) => row.role.code),
      isSuperAdmin,
    });

    return {
      userId,
      email: user.email,
      modules: listed.modules,
      available: listed.available,
      permissions: this.withTasksAdminDisplay(stored.length ? stored : computed, computed, stored, revoked),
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

    const priorStored = await this.listStored(userId);
    const priorGrant = priorStored.includes(OWNER_PERMISSIONS.workschd_tasks_admin);
    const priorRevoked = await this.hasTasksAdminRevoked(userId);
    const defaultGrant = await this.defaultTasksAdmin(userId);
    const wantsAdmin = unique.includes(OWNER_PERMISSIONS.workschd_tasks_admin);
    // The permissions page sends the displayed list. A leader default already includes
    // workschd_tasks_admin, so that row is stored only for an explicit grant.
    const storeGrant = wantsAdmin && (priorGrant || priorRevoked || !defaultGrant);
    const storeRevoke = !wantsAdmin && (priorGrant || priorRevoked || defaultGrant);

    await this.ensureRoles();

    const wantsWorkschd = unique.some(
      (code) => code.startsWith('workschd_') || code === OWNER_PERMISSIONS.platform_workschd,
    );
    if (wantsWorkschd) {
      await this.subscriptions.setSubscription(userId, 'workschd', true);
    }

    const toStore = unique.filter((code) => code !== OWNER_PERMISSIONS.workschd_tasks_admin);
    if (storeGrant) toStore.push(OWNER_PERMISSIONS.workschd_tasks_admin);
    if (storeRevoke) toStore.push(TASKS_ADMIN_OFF);

    const roles = await this.rbac.role.findMany({
      where: { code: { in: toStore } },
    });
    const roleByCode = new Map(roles.map((role) => [role.code, role.id]));
    // 저장된 권한 행을 지우고 다시 쓰는 동안 실패하면 사용자의 권한이 전부 사라지므로 한 트랜잭션으로 묶는다.
    await this.rbac.$transaction(async (tx) => {
      await tx.subjectRole.deleteMany({
        where: { module: OWNER_PERMISSION_MODULE, subjectId: userId },
      });
      for (const code of toStore) {
        const roleId = roleByCode.get(code);
        if (!roleId) continue;
        await tx.subjectRole.create({
          data: { module: OWNER_PERMISSION_MODULE, subjectId: userId, roleId },
        });
      }
    });

    const permissionOn = storeGrant || (!storeRevoke && defaultGrant);
    // ADMIN 계정 역할은 이 화면이 명시적으로 준 권한(priorGrant)을 끌 때만 걷어낸다.
    // 다른 경로(WorkSchd 관리 화면 등)로 받은 ADMIN 은 권한 저장으로 지우지 않는다.
    if (priorGrant && !permissionOn) {
      await this.removeWorkschdAdminRole(userId);
    }

    return this.describeUser(userId);
  }

  private withTasksAdminDisplay(
    base: OwnerPermission[],
    computed: OwnerPermission[],
    stored: OwnerPermission[],
    revoked: boolean,
  ): OwnerPermission[] {
    const admin = OWNER_PERMISSIONS.workschd_tasks_admin;
    const next: OwnerPermission[] = base.filter((code) => code !== admin);
    if (stored.includes(admin)) next.push(admin);
    else if (!revoked && computed.includes(admin)) next.push(admin);
    return next;
  }

  private async hasTasksAdminRevoked(userId: string): Promise<boolean> {
    const row = await this.rbac.subjectRole.findFirst({
      where: { module: OWNER_PERMISSION_MODULE, subjectId: userId, role: { code: TASKS_ADMIN_OFF } },
    });
    return Boolean(row);
  }

  private async defaultTasksAdmin(userId: string): Promise<boolean> {
    const listed = await this.subscriptions.listForUser(userId);
    const subjectRoles = await this.rbac.subjectRole.findMany({
      where: { subjectId: userId },
      include: { role: true },
    });
    const computed = ownerPermissionsFor({
      pageCodes: [],
      subscriptions: listed.modules,
      accountRoles: await this.accountRolesFor(userId),
      rbacRoles: subjectRoles.map((row) => row.role.code),
      isSuperAdmin: subjectRoles.some((row) => row.role.code === 'SUPER_ADMIN'),
    });
    return computed.includes(OWNER_PERMISSIONS.workschd_tasks_admin);
  }

  private async accountRolesFor(userId: string): Promise<string[]> {
    const link = await this.identity.moduleLink.findUnique({
      where: { userId_module: { userId, module: 'workschd' } },
    });
    const accountId = Number(link?.subjectId);
    if (!Number.isFinite(accountId)) return [];
    const roles = await workschdPrisma.accountRole.findMany({ where: { accountId } });
    return roles.map((role) => role.roleType);
  }

  private async ensureRoles() {
    for (const code of [...ALL_OWNER_PERMISSIONS, TASKS_ADMIN_OFF]) {
      const existing = await this.rbac.role.findUnique({ where: { code } });
      if (existing) continue;
      await this.rbac.role.create({
        data: { code, name: code, isSystem: true },
      });
    }
  }

  private async removeWorkschdAdminRole(userId: string) {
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
