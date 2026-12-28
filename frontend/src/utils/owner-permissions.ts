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
} as const

export function hasOwnerPermission(
  permissions: readonly string[] | null | undefined,
  code: string | undefined,
): boolean {
  if (!code) return true
  return Boolean(permissions?.includes(code))
}

export function postLoginPath(redirectQuery?: unknown): string {
  return typeof redirectQuery === 'string' && redirectQuery.startsWith('/') && !redirectQuery.startsWith('//')
    ? redirectQuery
    : '/workschd'
}
