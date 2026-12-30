/** Owner-facing permission names in 모듈_권한 form. */
export const OWNER_PERMISSIONS = {
  platform_landing: 'platform_landing',
  platform_hub: 'platform_hub',
  platform_dashboard: 'platform_dashboard',
  platform_workschd: 'platform_workschd',
  platform_subscription: 'platform_subscription',
  platform_user_permission: 'platform_user_permission',
  workschd_tasks: 'workschd_tasks',
  workschd_tasks_admin: 'workschd_tasks_admin',
  workschd_funeral: 'workschd_funeral',
} as const;

export type OwnerPermission = (typeof OWNER_PERMISSIONS)[keyof typeof OWNER_PERMISSIONS];

/** Existing colon RBAC codes mapped onto owner-facing names. */
export const RBAC_CODE_TO_OWNER: Record<string, OwnerPermission> = {
  'workschd:page:task-list-mobile': OWNER_PERMISSIONS.workschd_tasks,
  'workschd:page:funeral-board': OWNER_PERMISSIONS.workschd_funeral,
  'workschd:page:task-manage': OWNER_PERMISSIONS.workschd_tasks_admin,
  'workschd:page:task-manage-mobile': OWNER_PERMISSIONS.workschd_tasks_admin,
  'workschd:page:admin-dashboard': OWNER_PERMISSIONS.workschd_tasks_admin,
};

export const PLATFORM_MODULES = ['workschd', 'aviation', 'aipr', 'vision', 'invest'] as const;
export type PlatformModule = (typeof PLATFORM_MODULES)[number];

export const SUPER_ADMIN_EMAILS = ['minssan9@gmail.com', 'en9door@gmail.com'] as const;

export function isPlatformModule(value: string): value is PlatformModule {
  return (PLATFORM_MODULES as readonly string[]).includes(value);
}

export function ownerPermissionsFor(input: {
  pageCodes: readonly string[];
  subscriptions: readonly string[];
  accountRoles?: readonly string[];
  rbacRoles?: readonly string[];
  isSuperAdmin: boolean;
}): OwnerPermission[] {
  const granted = new Set<OwnerPermission>([
    OWNER_PERMISSIONS.platform_landing,
    OWNER_PERMISSIONS.platform_hub,
    OWNER_PERMISSIONS.platform_dashboard,
  ]);

  if (input.isSuperAdmin) {
    granted.add(OWNER_PERMISSIONS.platform_subscription);
    granted.add(OWNER_PERMISSIONS.platform_user_permission);
    granted.add(OWNER_PERMISSIONS.platform_workschd);
    granted.add(OWNER_PERMISSIONS.workschd_tasks);
    granted.add(OWNER_PERMISSIONS.workschd_tasks_admin);
    granted.add(OWNER_PERMISSIONS.workschd_funeral);
    return [...granted];
  }

  const subscribed = input.subscriptions.includes('workschd');
  if (subscribed) {
    granted.add(OWNER_PERMISSIONS.platform_workschd);
    granted.add(OWNER_PERMISSIONS.workschd_tasks);
    granted.add(OWNER_PERMISSIONS.workschd_funeral);
  }

  const roles = new Set([...(input.accountRoles ?? []), ...(input.rbacRoles ?? [])]);
  if (subscribed) {
    for (const code of input.pageCodes) {
      const mapped = RBAC_CODE_TO_OWNER[code];
      if (mapped) granted.add(mapped);
    }
    if (roles.has('ADMIN') || roles.has('TEAM_LEADER') || roles.has('SUPER_ADMIN')) {
      granted.add(OWNER_PERMISSIONS.workschd_tasks_admin);
    }
  }

  return [...granted];
}
