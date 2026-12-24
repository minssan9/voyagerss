import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { IdentityPrismaService } from '../identity/identity-prisma.service';
import { workschdPrisma } from '../../config/prisma';
import { RbacAssignmentService } from './rbac-assignment.service';
import { isPlatformModule, PLATFORM_MODULES } from './permissions/owner-permissions';

const parkedModule = (module: string) => `off:${module}`;

@Injectable()
export class ModuleSubscriptionService {
  constructor(
    private readonly identity: IdentityPrismaService,
    private readonly rbacAssignment: RbacAssignmentService,
  ) {}

  async listForUser(userId: string) {
    const links = await this.identity.moduleLink.findMany({ where: { userId } });
    return {
      userId,
      modules: links.map((link) => link.module).filter((module) => isPlatformModule(module)),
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
    if (module !== 'workschd') await this.rbacAssignment.restoreRoles(userId, module);

    const existing = await this.identity.moduleLink.findUnique({
      where: { userId_module: { userId, module } },
    });
    if (existing) {
      if (module === 'workschd') await this.rbacAssignment.assignDefaultWorkschdViewer(userId);
      return;
    }

    let subjectId = userId;
    if (module === 'workschd') {
      subjectId = String(await this.workschdAccountId(userId, email, displayName));
      await this.rbacAssignment.assignDefaultWorkschdViewer(userId);
    }

    await this.identity.moduleLink.create({
      data: { userId, module, subjectId },
    });
  }

  private async disable(userId: string, module: string) {
    const link = await this.identity.moduleLink.findUnique({
      where: { userId_module: { userId, module } },
    });
    await this.identity.moduleLink.deleteMany({ where: { userId, module } });
    if (module === 'workschd' && link) {
      await this.identity.moduleLink.deleteMany({ where: { userId, module: parkedModule(module) } });
      await this.identity.moduleLink.create({
        data: { userId, module: parkedModule(module), subjectId: link.subjectId },
      });
    }
    await this.rbacAssignment.parkRoles(userId, module);
  }

  private async workschdAccountId(userId: string, email: string | null, displayName: string | null) {
    const parked = await this.identity.moduleLink.findUnique({
      where: { userId_module: { userId, module: parkedModule('workschd') } },
    });
    if (parked) {
      const accountId = Number(parked.subjectId);
      const account = Number.isFinite(accountId)
        ? await workschdPrisma.account.findUnique({ where: { accountId }, select: { accountId: true } })
        : null;
      await this.identity.moduleLink.deleteMany({ where: { userId, module: parkedModule('workschd') } });
      if (account) return account.accountId;
    }
    return this.ensureWorkschdAccount(email, displayName);
  }

  private async ensureWorkschdAccount(email: string | null, displayName: string | null): Promise<number> {
    if (email) {
      const existing = await workschdPrisma.account.findFirst({
        where: { email },
        select: { accountId: true },
      });
      if (existing) {
        const roles = await workschdPrisma.accountRole.findMany({ where: { accountId: existing.accountId } });
        if (!roles.length) {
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
