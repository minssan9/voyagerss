import { AuthUser } from '../decorators/user.decorator';

export type TeamMemberRef = { accountId: number; role: string };

export function canManageTask(
  user: AuthUser,
  task: { createdBy: number; teamId: number },
  teamMembers: TeamMemberRef[],
): boolean {
  if (user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN')) {
    return true;
  }
  const accountId = user.accountId;
  if (accountId == null) {
    return false;
  }
  if (task.createdBy === accountId) {
    return true;
  }
  const membership = teamMembers.find((m) => m.accountId === accountId);
  if (membership?.role === 'LEADER') {
    return true;
  }
  if (user.roles.includes('MANAGER') && membership) {
    return true;
  }
  return false;
}