export interface ModuleAccessUser {
  isWorker: boolean
  rbacProfile: { isAdmin: boolean; isSuperAdmin?: boolean; modules: string[]; subscriptions?: string[] } | null
}

/** Sidebar / header module visibility: super admin or module subscriber. */
export function canAccessModule(user: ModuleAccessUser, moduleCode: string): boolean {
  const profile = user.rbacProfile
  if (!profile) return false
  if (profile.isSuperAdmin) return true
  const allowed = profile.subscriptions ?? profile.modules
  if (user.isWorker) return moduleCode === 'workschd' && allowed.includes('workschd')
  return allowed.includes(moduleCode)
}

/** Workers normally only see workerNav children; test / module-granted users see full section. */
export function showFullModuleChildren(user: ModuleAccessUser, moduleCode: string): boolean {
  if (!user.isWorker) return true
  return canAccessModule(user, moduleCode) && moduleCode !== 'workschd'
}
