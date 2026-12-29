import { IdentityPrismaService } from '../identity/identity-prisma.service';
import { workschdPrisma } from '../../config/prisma';

export interface SubjectDisplay {
  subjectId: string;
  identityUserId: string | null;
  displayName: string | null;
  email: string | null;
  label: string;
  missing: boolean;
}

export function formatSubjectLabel(input: {
  subjectId: string;
  displayName?: string | null;
  email?: string | null;
  missing?: boolean;
  moduleSubjectHint?: string;
}): string {
  const name = input.displayName?.trim();
  const email = input.email?.trim();
  if (name && email) return `${name} (${email})`;
  if (name) return name;
  if (email) return email;
  if (input.moduleSubjectHint) return `${input.moduleSubjectHint} · ${input.subjectId}`;
  if (input.missing) return `알 수 없는 대상 · ${shortSubjectId(input.subjectId)}`;
  return shortSubjectId(input.subjectId);
}

export function shortSubjectId(subjectId: string): string {
  if (subjectId.length <= 16) return subjectId;
  return `${subjectId.slice(0, 10)}…`;
}

export function subjectDisplayMatches(display: SubjectDisplay | undefined, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (!display) return false;
  const hay = [display.label, display.displayName, display.email, display.subjectId, display.identityUserId]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}

export async function resolveSubjectDisplays(
  identity: IdentityPrismaService,
  subjectIds: string[],
): Promise<Map<string, SubjectDisplay>> {
  const unique = [...new Set(subjectIds.filter(Boolean))];
  const map = new Map<string, SubjectDisplay>();
  if (!unique.length) return map;

  const users = await identity.user.findMany({
    where: { id: { in: unique } },
    select: { id: true, email: true, displayName: true },
  });
  for (const user of users) {
    map.set(user.id, {
      subjectId: user.id,
      identityUserId: user.id,
      displayName: user.displayName,
      email: user.email,
      label: formatSubjectLabel({
        subjectId: user.id,
        displayName: user.displayName,
        email: user.email,
      }),
      missing: false,
    });
  }

  const remaining = unique.filter((id) => !map.has(id));
  if (remaining.length) {
    const links = await identity.moduleLink.findMany({
      where: { subjectId: { in: remaining } },
      include: { user: { select: { id: true, email: true, displayName: true } } },
    });
    for (const link of links) {
      map.set(link.subjectId, {
        subjectId: link.subjectId,
        identityUserId: link.user.id,
        displayName: link.user.displayName,
        email: link.user.email,
        label: formatSubjectLabel({
          subjectId: link.subjectId,
          displayName: link.user.displayName,
          email: link.user.email,
          moduleSubjectHint: link.module,
        }),
        missing: false,
      });
    }
  }

  const stillRemaining = unique.filter((id) => !map.has(id));
  const numericIds = stillRemaining
    .map((id) => ({ id, n: Number(id) }))
    .filter((row) => Number.isFinite(row.n) && row.n > 0);
  if (numericIds.length) {
    const accounts = await workschdPrisma.account.findMany({
      where: { accountId: { in: numericIds.map((row) => row.n) } },
      select: { accountId: true, username: true, email: true },
    });
    const accountById = new Map(accounts.map((a) => [a.accountId, a]));
    for (const row of numericIds) {
      const account = accountById.get(row.n);
      if (!account) continue;
      map.set(row.id, {
        subjectId: row.id,
        identityUserId: null,
        displayName: account.username,
        email: account.email,
        label: formatSubjectLabel({
          subjectId: row.id,
          displayName: account.username,
          email: account.email,
          moduleSubjectHint: 'workschd',
        }),
        missing: false,
      });
    }
  }

  for (const subjectId of unique) {
    if (map.has(subjectId)) continue;
    map.set(subjectId, {
      subjectId,
      identityUserId: null,
      displayName: null,
      email: null,
      label: formatSubjectLabel({ subjectId, missing: true }),
      missing: true,
    });
  }

  return map;
}