import { canManageTask } from './task-access';
import { AuthUser } from '../decorators/user.decorator';

type AccountContact = { accountId: number; username?: string; email?: string | null; phone?: string | null };

function redactAccountContact(account: AccountContact, viewerAccountId: number | undefined): AccountContact {
  if (viewerAccountId != null && account.accountId === viewerAccountId) {
    return account;
  }
  const { email: _e, phone: _p, ...rest } = account;
  return rest;
}

export function redactTaskEmployeeContacts<T extends { accountId: number; account?: AccountContact | null }>(
  rows: T[],
  viewerAccountId: number | undefined,
  canManage: boolean,
): T[] {
  if (canManage) return rows;
  return rows.map((row) => {
    if (!row.account) return row;
    return { ...row, account: redactAccountContact(row.account, viewerAccountId) };
  });
}

export function viewerCanManageTask(
  user: AuthUser,
  task: { createdBy: number; teamId: number; team?: { teamMembers?: { accountId: number; role: string }[] } },
): boolean {
  const members = task.team?.teamMembers ?? [];
  return canManageTask(user, task, members);
}