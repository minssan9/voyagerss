import { ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { TaskOwnerGuard } from './task-owner.guard';

function mockContext(user: any, params: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user, params }),
    }),
  } as unknown as ExecutionContext;
}

describe('TaskOwnerGuard', () => {
  const prisma = {
    task: {
      findUnique: jest.fn(),
    },
  };
  const guard = new TaskOwnerGuard(prisma as any);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('allows ADMIN and SUPER_ADMIN without hitting prisma', async () => {
    await expect(
      guard.canActivate(mockContext({ accountId: 1, roles: ['ADMIN'] }, { id: '5' })),
    ).resolves.toBe(true);
    expect(prisma.task.findUnique).not.toHaveBeenCalled();
  });

  it('allows a team LEADER of the same team even if another account created the task', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 5,
      createdBy: 99,
      teamId: 10,
      team: { teamMembers: [{ accountId: 7, role: 'LEADER' }] },
    });

    await expect(
      guard.canActivate(mockContext({ accountId: 7, email: 'l@x.com', roles: ['TEAM_LEADER'] }, { id: '5' })),
    ).resolves.toBe(true);
  });

  it('rejects a leader from another team', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 5,
      createdBy: 99,
      teamId: 10,
      team: { teamMembers: [{ accountId: 8, role: 'LEADER' }] },
    });

    await expect(
      guard.canActivate(mockContext({ accountId: 7, email: 'l@x.com', roles: ['TEAM_LEADER'] }, { id: '5' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects non-numeric task IDs with ForbiddenException and missing tasks with NotFoundException', async () => {
    await expect(
      guard.canActivate(mockContext({ accountId: 7, roles: ['TEAM_LEADER'] }, { id: 'abc' })),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prisma.task.findUnique.mockResolvedValue(null);
    await expect(
      guard.canActivate(mockContext({ accountId: 7, roles: ['TEAM_LEADER'] }, { id: '999' })),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
