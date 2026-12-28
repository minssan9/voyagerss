import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { RbacService } from '../rbac.service';

@Injectable()
export class SuperAdminGuard implements CanActivate {
  constructor(private readonly rbacService: RbacService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const subjectId = req.user?.identityUserId ? String(req.user.identityUserId) : undefined;
    if (!subjectId) {
      throw new UnauthorizedException('Authentication required');
    }
    const allowed = await this.rbacService.isSuperAdmin(subjectId);
    if (!allowed) {
      throw new ForbiddenException('Super-admin access required');
    }
    return true;
  }
}
