import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, ExtractJwt } from 'passport-jwt';
import { configService } from '../../../config/config-service';
import { WorkschdPrismaService } from '../../../prisma/workschd-prisma.service';
import { IdentityPrismaService } from '../../identity/identity-prisma.service';
import { AuthUser } from '../decorators/user.decorator';
import { RbacPrismaService } from '../../../prisma/rbac-prisma.service';

interface JwtPayload {
  sub?: string;
  userId?: number;
  accountId?: number;
  email?: string;
  roles?: string[];
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: WorkschdPrismaService,
    private readonly identityPrisma: IdentityPrismaService,
    private readonly rbacPrisma: RbacPrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKeyProvider: (_req: unknown, _token: unknown, done: (err: Error | null, secret?: string) => void) => {
        done(null, configService.get('JWT_SECRET', 'default_secret')!);
      },
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    if (payload.sub && Number.isNaN(Number(payload.sub))) {
      const identityUserId = payload.sub;
      const identityUser = await this.identityPrisma.user.findUnique({
        where: { id: identityUserId },
      });

      if (!identityUser || identityUser.status !== 'ACTIVE') {
        throw new UnauthorizedException('Invalid token');
      }

      const link = await this.identityPrisma.moduleLink.findUnique({
        where: { userId_module: { userId: identityUserId, module: 'workschd' } },
      });

      if (!link) {
        const roles = await this.rolesWithSuperAdmin(identityUserId, []);
        const email = identityUser.email ?? payload.email ?? '';
        if (roles.includes('SUPER_ADMIN') && email) {
          const account = await this.prisma.account.findFirst({
            where: { email },
            include: { accountRoles: true },
          });
          if (account?.status === 'ACTIVE') {
            return {
              accountId: account.accountId,
              email: account.email ?? email,
              roles: await this.rolesWithSuperAdmin(
                identityUserId,
                account.accountRoles.map((r: { roleType: string }) => r.roleType),
              ),
              identityUserId,
            };
          }
        }
        return { email, roles, identityUserId };
      }

      const accountId = Number(link.subjectId);
      const account = await this.prisma.account.findUnique({
        where: { accountId },
        include: { accountRoles: true },
      });

      if (!account || account.status !== 'ACTIVE') {
        throw new UnauthorizedException('Invalid token or inactive account');
      }

      return {
        accountId: account.accountId,
        email: account.email ?? payload.email ?? '',
        roles: await this.rolesWithSuperAdmin(
          identityUserId,
          account.accountRoles.map((r: { roleType: string }) => r.roleType),
        ),
        identityUserId,
      };
    }

    const accountId = payload.accountId ?? payload.userId;
    if (!accountId) throw new UnauthorizedException('Invalid token');

    const account = await this.prisma.account.findUnique({
      where: { accountId },
      include: { accountRoles: true },
    });

    if (!account || account.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid token or inactive account');
    }

    return {
      accountId: account.accountId,
      email: account.email ?? '',
      roles: account.accountRoles.map((r: { roleType: string }) => r.roleType),
    };
  }

  private async rolesWithSuperAdmin(identityUserId: string, roles: string[]): Promise<string[]> {
    const next = [...roles];
    const superAdmin = await this.rbacPrisma.subjectRole.findFirst({
      where: { subjectId: identityUserId, role: { code: 'SUPER_ADMIN' } },
    });
    if (superAdmin) {
      if (!next.includes('SUPER_ADMIN')) next.push('SUPER_ADMIN');
      if (!next.includes('ADMIN')) next.push('ADMIN');
    }
    const storedAdmin = await this.rbacPrisma.subjectRole.findFirst({
      where: { module: 'owner', subjectId: identityUserId, role: { code: 'workschd_tasks_admin' } },
    });
    if (storedAdmin && !next.includes('ADMIN')) next.push('ADMIN');
    return next;
  }
}
