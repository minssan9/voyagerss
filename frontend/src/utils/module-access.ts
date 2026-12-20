/** README local test accounts — always see all modules in nav. */
export const LOCAL_TEST_EMAILS = new Set([
  'leader@example.com',
  'member@example.com',
  'admin@workschd.test',
])

export interface ModuleAccessUser {
  email?: string | null
  isWorker: boolean
  rbacProfile: { isAdmin: boolean; isSuperAdmin?: boolean; modules: string[]; subscriptions?: string[] } | null
}

export function isLocalTestAccount(email: string | null | undefined): boolean {
  if (!email) return false
  return LOCAL_TEST_EMAILS.has(email.trim().toLowerCase())
}

/** Sidebar / header module visibility: admin, module holder, or local test account. */
export function canAccessModule(user: ModuleAccessUser, moduleCode: string): boolean {
  if (isLocalTestAccount(user.email)) return true
  const profile = user.rbacProfile
  if (!profile) return false
  if (profile.isSuperAdmin) return true
  const allowed = profile.subscriptions ?? profile.modules
  if (user.isWorker) return moduleCode === 'workschd' && allowed.includes('workschd')
  return allowed.includes(moduleCode)
}

/** Workers normally only see workerNav children; test / module-granted users see full section. */
export function showFullModuleChildren(user: ModuleAccessUser, moduleCode: string): boolean {
  if (isLocalTestAccount(user.email)) return true
  if (!user.isWorker) return true
  return canAccessModule(user, moduleCode) && moduleCode !== 'workschd'
}
