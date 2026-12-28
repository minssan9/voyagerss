import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client-identity';
import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { IdentityPrismaService } from '../identity/identity-prisma.service';
import { IdentityService } from '../identity/identity.service';
import { RbacPrismaService } from '../../prisma/rbac-prisma.service';
import { workschdPrisma } from '../../config/prisma';
import { isPlatformModule } from '../rbac/permissions/owner-permissions';

const USER_STATUSES = ['ACTIVE', 'INACTIVE'];

export class CreateAdminUserDto {
  @IsEmail() email: string;
  @IsString() @IsNotEmpty() @MaxLength(100) displayName: string;
  @IsString() @MinLength(8) @MaxLength(72) password: string;
}

export class UpdateAdminUserDto {
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) displayName?: string;
  @IsOptional() @IsIn(USER_STATUSES) status?: string;
  @IsOptional() @IsString() @MinLength(8) @MaxLength(72) password?: string;
}

const userSelect = {
  id: true,
  email: true,
  displayName: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  moduleLinks: { select: { module: true, subjectId: true } },
} as const;

@Injectable()
export class AdminUserService {
  constructor(
    private readonly prisma: IdentityPrismaService,
    private readonly identity: IdentityService,
    private readonly rbac: RbacPrismaService,
  ) {}

  async list() {
    const users = await this.prisma.user.findMany({
      select: userSelect,
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });
    const roles = await this.rbac.subjectRole.findMany({
      where: { subjectId: { in: users.map((user) => user.id) }, NOT: { module: 'owner' } },
      include: { role: true },
    });
    return users.map((user) => this.toView(user, roles.filter((row) => row.subjectId === user.id)));
  }

  async get(id: string) {
    const user = await this.find(id);
    const roles = await this.rbac.subjectRole.findMany({
      where: { subjectId: id, NOT: { module: 'owner' } },
      include: { role: true },
    });
    return this.toView(user, roles);
  }

  async create(dto: CreateAdminUserDto) {
    try {
      const user = await this.identity.signup(dto.email.trim().toLowerCase(), dto.password, dto.displayName.trim());
      return this.get(user.id);
    } catch (error: any) {
      if (error?.status === 409) throw new ConflictException('Email already registered');
      throw error;
    }
  }

  async update(id: string, dto: UpdateAdminUserDto, actorId: string) {
    const user = await this.find(id);
    if (id === actorId && dto.status && dto.status !== 'ACTIVE') {
      throw new BadRequestException('Cannot deactivate your own account');
    }
    const email = dto.email?.trim().toLowerCase();
    const accountId = this.workschdAccountId(user.moduleLinks);
    if (email && email !== user.email) {
      const taken = await this.prisma.user.findFirst({ where: { email, NOT: { id } } });
      const takenAccount = await workschdPrisma.account.findFirst({
        where: { email, ...(accountId ? { NOT: { accountId } } : {}) },
        select: { accountId: true },
      });
      if (taken || takenAccount) throw new ConflictException('Email already registered');
    }

    const passwordHash = dto.password ? await bcrypt.hash(dto.password, 10) : undefined;
    await this.prisma.user.update({
      where: { id },
      data: { email, displayName: dto.displayName?.trim(), status: dto.status, passwordHash },
    });
    if (accountId && (email || dto.status || passwordHash)) {
      await workschdPrisma.account.updateMany({
        where: { accountId },
        data: { email, status: dto.status, password: passwordHash },
      });
    }
    return this.get(id);
  }

  async remove(id: string, actorId: string) {
    if (id === actorId) throw new BadRequestException('Cannot delete your own account');
    const user = await this.find(id);
    const accountId = this.workschdAccountId(user.moduleLinks);
    // Legacy workschd login recreates a missing identity user, so the linked account must be disabled.
    if (accountId) {
      await workschdPrisma.account.updateMany({ where: { accountId }, data: { status: 'INACTIVE' } });
    }
    await this.rbac.subjectRole.deleteMany({ where: { subjectId: { in: [id, `off:${id}`] } } });
    await this.prisma.$transaction([
      this.prisma.oauthAccount.deleteMany({ where: { userId: id } }),
      this.prisma.moduleLink.deleteMany({ where: { userId: id } }),
      this.prisma.user.delete({ where: { id } }),
    ]);
  }

  private async find(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: userSelect });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private workschdAccountId(links: { module: string; subjectId: string }[]): number | null {
    const link = links.find((row) => row.module === 'workschd' || row.module === 'off:workschd');
    const accountId = Number(link?.subjectId);
    return link && Number.isInteger(accountId) ? accountId : null;
  }

  private toView(
    { moduleLinks, ...user }: Prisma.UserGetPayload<{ select: typeof userSelect }>,
    roles: { module: string; role: { code: string } }[],
  ) {
    return {
      ...user,
      modules: moduleLinks.map((link) => link.module).filter(isPlatformModule),
      roles: roles.map((row) => `${row.module}:${row.role.code}`),
    };
  }
}
