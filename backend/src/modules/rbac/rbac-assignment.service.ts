import { Injectable } from '@nestjs/common';
import { RbacPrismaService } from '../../prisma/rbac-prisma.service';

@Injectable()
export class RbacAssignmentService {
  constructor(private readonly rbac: RbacPrismaService) {}

  // 구독 해제 중인 역할은 `off:<userId>` 로 옮겨 둔다. 어떤 권한 검사에도 잡히지 않고 재구독 때 되돌린다.
  async parkRoles(identityUserId: string, module: string): Promise<void> {
    await this.moveRoles(module, identityUserId, `off:${identityUserId}`);
  }

  async hasParkedRoles(identityUserId: string, module: string): Promise<boolean> {
    const row = await this.rbac.subjectRole.findFirst({
      where: { module, subjectId: `off:${identityUserId}` },
    });
    return Boolean(row);
  }

  async restoreRoles(identityUserId: string, module: string): Promise<void> {
    await this.moveRoles(module, `off:${identityUserId}`, identityUserId);
  }

  async assignDefaultWorkschdViewer(identityUserId: string): Promise<void> {
    await this.restoreRoles(identityUserId, 'workschd');

    const existing = await this.rbac.subjectRole.findFirst({
      where: { module: 'workschd', subjectId: identityUserId },
    });
    if (existing) return;

    const viewerRole = await this.rbac.role.findUnique({ where: { code: 'VIEWER' } });
    if (!viewerRole) return;

    await this.rbac.subjectRole.create({
      data: { module: 'workschd', subjectId: identityUserId, roleId: viewerRole.id },
    });
  }

  // 복사 후 삭제: 중간에 실패해도 역할이 사라지지 않는다.
  private async moveRoles(module: string, from: string, to: string): Promise<void> {
    const rows = await this.rbac.subjectRole.findMany({ where: { module, subjectId: from } });
    if (!rows.length) return;
    await this.rbac.subjectRole.createMany({
      data: rows.map((row) => ({ module, subjectId: to, roleId: row.roleId })),
      skipDuplicates: true,
    });
    await this.rbac.subjectRole.deleteMany({ where: { module, subjectId: from } });
  }
}
