/**
 * Assign RBAC SUPER_ADMIN to known owner emails when those identity users exist.
 *
 * Default is dry-run. This script never creates accounts.
 *
 * Local:
 *   cd backend && npx ts-node -r tsconfig-paths/register -r ./src/load-env.ts src/modules/rbac/assign-super-admin.ts
 *
 * Production (owner approval required; do not run from this task):
 *   cd backend && ALLOW_PRODUCTION_SUPER_ADMIN=1 APPLY=1 \
 *     npx ts-node -r tsconfig-paths/register -r ./src/load-env.ts src/modules/rbac/assign-super-admin.ts
 */
import { PrismaClient as IdentityClient } from '@prisma/client-identity';
import { PrismaClient as RbacClient } from '@prisma/client-rbac';
import { SUPER_ADMIN_EMAILS } from './permissions/owner-permissions';

const identity = new IdentityClient();
const rbac = new RbacClient();

const MODULES = ['ALL', 'platform', 'workschd', 'aviation', 'aipr', 'vision'] as const;

function isLocalDb(url?: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return lower.includes('localhost') || lower.includes('127.0.0.1') || lower.startsWith('file:');
}

export async function assignSuperAdmins(apply: boolean) {
  const role = await rbac.role.findUnique({ where: { code: 'SUPER_ADMIN' } });
  if (!role) {
    throw new Error('SUPER_ADMIN role is missing. Run seed:rbac first.');
  }

  const report: Array<{ email: string; userId: string | null; assigned: boolean }> = [];

  for (const email of SUPER_ADMIN_EMAILS) {
    const user =
      (await identity.user.findFirst({ where: { email } })) ??
      (await identity.user.findFirst({ where: { email: email.toLowerCase() } }));

    if (!user) {
      report.push({ email, userId: null, assigned: false });
      continue;
    }

    if (apply) {
      for (const module of MODULES) {
        const existing = await rbac.subjectRole.findFirst({
          where: { module, subjectId: user.id, roleId: role.id },
        });
        if (!existing) {
          await rbac.subjectRole.create({
            data: { module, subjectId: user.id, roleId: role.id },
          });
        }
      }
    }

    report.push({ email, userId: user.id, assigned: apply });
  }

  return report;
}

async function main() {
  const apply = process.env.APPLY === '1';
  const url = process.env.DATABASE_URL;
  if (apply && !isLocalDb(url) && process.env.ALLOW_PRODUCTION_SUPER_ADMIN !== '1') {
    throw new Error('Refusing to write a non-local DB without ALLOW_PRODUCTION_SUPER_ADMIN=1');
  }

  const report = await assignSuperAdmins(apply);
  console.log(apply ? 'Applied SUPER_ADMIN assignment' : 'Dry-run SUPER_ADMIN assignment');
  for (const row of report) {
    if (!row.userId) {
      console.log(`- ${row.email}: identity user not found`);
    } else {
      console.log(`- ${row.email}: user ${row.userId} ${apply ? 'assigned' : 'would be assigned'}`);
    }
  }
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(async () => {
      await identity.$disconnect();
      await rbac.$disconnect();
    });
}
