import { Injectable, CanActivate, ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { WorkschdPrismaService } from '../../../prisma/workschd-prisma.service';
import { AuthUser } from '../decorators/user.decorator';
import { canManageTask } from '../utils/task-access';

@Injectable()
export class TaskOwnerGuard implements CanActivate {
  constructor(private readonly prisma: WorkschdPrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest();
    const user: AuthUser = req.user;
    if (!user) throw new ForbiddenException('Unauthorized');
    if (user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN')) return true;

    const taskId = Number.parseInt(req.params.id ?? req.params.taskId, 10);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      throw new ForbiddenException('Task ID is required');
    }

    const task = await this.prisma.task.findUnique({
      where: { id: taskId },
      include: { team: { include: { teamMembers: true } } },
    });
    if (!task) throw new NotFoundException('Task not found');
    if (!canManageTask(user, task, task.team?.teamMembers ?? [])) {
      throw new ForbiddenException('Not authorized to manage this task');
    }

    return true;
  }
}
