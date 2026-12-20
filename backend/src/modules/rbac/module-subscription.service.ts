import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { IdentityPrismaService } from '../identity/identity-prisma.service';
import { RbacPrismaService } from '../../prisma/rbac-prisma.service';
import { workschdPrisma } from '../../config/prisma';
import { RbacAssignmentService } from './rbac-assignment.service';
import { isPlatformModule, PLATFORM_MODULES } from './permissions/owner-permissions';

@Injectable()
export class ModuleSubscriptionService {
  constructor(
    private readonly identity: IdentityPrismaService,
    private readonly rbac: RbacPrismaService,
    private readonly rbacAssignment: RbacAssignmentService,
  ) {}

  async listForUser(userId: string) {
    const links = await this.identity.moduleLink.findMany({ where: { userId } });
    return {
      userId,
      modules: links.map((link) => link.module),
      available: [...PLATFORM_MODULES],
    };
  }

  async setSubscription(userId: string, module: string, enabled: boolean) {
    if (!isPlatformModule(module)) {
      throw new BadRequestException(`Unknown module: ${module}`);
    }

    const user = await this.identity.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Identity user not found');

    if (enabled) {
      await this.enable(user.id, user.email, user.displayName, module);
    } else {
      await this.disable(user.id, module);
    }

    return this.listForUser(userId);
  }

  async findUserIdByEmail(email: string): Promise<string | null> {
    const user = await this.identity.user.findFirst({
      where: { email: email.trim().toLowerCase() },
    });
    if (user) return user.id;
    const mixed = await this.identity.user.findFirst({ where: { email: email.trim() } });
    return mixed?.id ?? null;
  }

  private async enable(
    userId: string,
    email: string | null,
    displayName: string | null,
    module: string,
  ) {
    const existing = await this.identity.moduleLink.findUnique({
      where: { userId_module: { userId, module } },
    });
    if (existing) {
      if (module === 'workschd') await this.rbacAssignment.assignDefaultWorkschdViewer(userId);
      return;
    }

    let subjectId = userId;
    if (module === 'workschd') {
      subjectId = String(await this.ensureWorkschdAccount(email, displayName));
      await this.rbacAssignment.assignDefaultWorkschdViewer(userId);
    }

    await this.identity.moduleLink.create({
      data: { userId, module, subjectId },
    });
  }

  private async disable(userId: string, module: string) {
    await this.identity.moduleLink.deleteMany({ where: { userId, module } });
    await this.rbac.subjectRole.deleteMany({ where: { subjectId: userId, module } });
  }

  private async ensureWorkschdAccount(email: string | null, displayName: string | null): Promise<number> {
    if (email) {
      const existing = await workschdPrisma.account.findFirst({
        where: { email },
        select: { accountId: true },
      });
      if (existing) {
        const roles = await workschdPrisma.accountRole.findMany({ where: { accountId: existing.accountId } });
        if (!roles.some((role) => ['USER', 'HELPER', 'WORKER', 'MEMBER', 'ROLE_USER', 'ADMIN', 'TEAM_LEADER', 'MANAGER'].includes(role.roleType))) {
          await workschdPrisma.accountRole.create({ data: { accountId: existing.accountId, roleType: 'USER' } });
        }
        return existing.accountId;
      }
    }

    const password = await bcrypt.hash(`${Date.now()}-${Math.random().toString(36)}`, 10);
    const created = await workschdPrisma.account.create({
      data: {
        username: displayName || email || 'user',
        email,
        password,
        status: 'ACTIVE',
        accountRoles: { create: [{ roleType: 'USER' }] },
      },
      select: { accountId: true },
    });
    return created.accountId;
  }
}
