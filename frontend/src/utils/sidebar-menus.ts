import * as moduleAccess from '@/utils/module-access'

export interface SidebarAccessUser {
  isWorker: boolean
  rbacProfile: {
    isAdmin?: boolean
    isSuperAdmin?: boolean
    modules?: string[]
    subscriptions?: string[]
    permissions?: string[]
  } | null
  user?: { accountRoles?: Array<{ roleType: string }> } | null
}

export function accessUser(input: SidebarAccessUser): moduleAccess.ModuleAccessUser {
  return {
    isWorker: input.isWorker,
    rbacProfile: input.rbacProfile as moduleAccess.ModuleAccessUser['rbacProfile'],
  }
}

export function canSeeProject(user: SidebarAccessUser, project: string): boolean {
  if (project === 'admin') {
    const isAdmin = Boolean(user.user?.accountRoles?.some((ar) => ar.roleType === 'ADMIN'))
    return Boolean(user.rbacProfile?.isSuperAdmin || isAdmin)
  }
  return moduleAccess.canAccessModule(accessUser(user), project)
}

export function isSidebarChildVisible(child: any, project: string, user: SidebarAccessUser): boolean {
  if (child.hidden || child.meta?.hidden) return false
  if (child.path === '' && child.redirect) return false
  if (user.isWorker && !moduleAccess.showFullModuleChildren(accessUser(user), project)) {
    return Boolean(child.meta?.workerNav)
  }
  if (child.meta?.ownerPermission && !user.rbacProfile?.isSuperAdmin) {
    if (!user.rbacProfile?.permissions?.includes(child.meta.ownerPermission)) return false
  }
  if (child.meta?.roles?.length && !user.rbacProfile?.isSuperAdmin) {
    if (!user.user?.accountRoles) return false
    const hasRole = child.meta.roles.some((role: string) =>
      user.user!.accountRoles!.some((ar) => ar.roleType === role),
    )
    if (!hasRole) return false
  }
  if (child.meta?.superAdminOnly && !user.rbacProfile?.isSuperAdmin) return false
  return true
}

const COMMON_EXCLUDED_NAMES = [
  'PrivacyPolicy', 'Terms', 'login', 'redirect', 'Signup',
  'AccountProfile', 'AccountSchedule', 'Unauthorized', 'Forbidden',
  'NotFound', 'Aviation', 'Workschd', 'WorkschdLogin',
  'Aipr', 'Vision', 'Invest', 'AuthCallback', 'Dashboard',
]

export function isCommonSidebarRoute(route: any, user: SidebarAccessUser): boolean {
  if (user.isWorker) return false
  if (COMMON_EXCLUDED_NAMES.includes(route.name as string)) return false
  if (route.hidden || route.meta?.hidden) return false
  if (route.meta?.project) return false
  if (route.meta?.superAdminOnly && !user.rbacProfile?.isSuperAdmin) return false
  return true
}

export function isWorkschdAdminRole(user: SidebarAccessUser): boolean {
  if (user.rbacProfile?.isSuperAdmin) return true
  const roles = user.user?.accountRoles ?? []
  return roles.some((r) => r.roleType === 'ADMIN' || r.roleType === 'SUPER_ADMIN')
}

export const WORKSCHD_ADMIN_NAV = [
  { name: 'AdminDashboard', matchNames: ['AdminDashboard'], labelKey: 'routes.adminDashboard', adminOnly: true },
  { name: 'TeamManage', matchNames: ['TeamManage'], labelKey: 'routes.teamManage', adminOnly: false },
  { name: 'ShopManage', matchNames: ['ShopManage'], labelKey: 'routes.shopManage', adminOnly: false },
  { name: 'TaskManage', matchNames: ['TaskManage'], labelKey: 'routes.taskManage', adminOnly: false },
  { name: 'WorkschdSettings', matchNames: ['WorkschdSettings'], labelKey: 'routes.workschdSettings', adminOnly: true },
] as const

export function workschdAdminNavItems(user: SidebarAccessUser) {
  const admin = isWorkschdAdminRole(user)
  return WORKSCHD_ADMIN_NAV.filter((item) => !item.adminOnly || admin)
}

export const HELP_SECTION_IDS = [
  'aviation-charts',
  'consulting',
  'billing',
  'consulting-admin',
  'appearance',
] as const

export const LEGAL_DOCS = ['terms', 'refund', 'privacy'] as const
