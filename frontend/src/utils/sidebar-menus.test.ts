import { describe, expect, it } from 'vitest'
import {
  canSeeProject,
  isCommonSidebarRoute,
  isSidebarChildVisible,
  workschdAdminNavItems,
} from './sidebar-menus'

const guest = { isWorker: false, rbacProfile: null, user: null }

const subscriber = {
  isWorker: false,
  rbacProfile: { isSuperAdmin: false, modules: ['workschd'], subscriptions: ['workschd'], permissions: [] },
  user: { accountRoles: [{ roleType: 'TEAM_LEADER' }] },
}

const worker = {
  isWorker: true,
  rbacProfile: { isSuperAdmin: false, modules: ['workschd'], subscriptions: ['workschd'], permissions: [] },
  user: { accountRoles: [{ roleType: 'WORKER' }] },
}

const superAdmin = {
  isWorker: false,
  rbacProfile: { isSuperAdmin: true, modules: [], subscriptions: [], permissions: ['platform_user_permission'] },
  user: { accountRoles: [{ roleType: 'ADMIN' }] },
}

describe('sidebar menu permission filtering', () => {
  it('hides module and admin trees from guests', () => {
    expect(canSeeProject(guest, 'workschd')).toBe(false)
    expect(canSeeProject(guest, 'admin')).toBe(false)
  })

  it('shows subscribed modules and hides admin for a team leader', () => {
    expect(canSeeProject(subscriber, 'workschd')).toBe(true)
    expect(canSeeProject(subscriber, 'aviation')).toBe(false)
    expect(canSeeProject(subscriber, 'admin')).toBe(false)
  })

  it('shows the admin tree for a super admin', () => {
    expect(canSeeProject(superAdmin, 'admin')).toBe(true)
    expect(canSeeProject(superAdmin, 'vision')).toBe(true)
  })

  it('keeps workerNav children only for workers', () => {
    expect(isSidebarChildVisible({ path: 'm/tasks', meta: { workerNav: true } }, 'workschd', worker)).toBe(true)
    expect(isSidebarChildVisible({ path: 'admin/team', meta: { surface: 'admin' } }, 'workschd', worker)).toBe(false)
    expect(isSidebarChildVisible({ path: 'admin/team', meta: { roles: ['ADMIN', 'TEAM_LEADER'] } }, 'workschd', subscriber)).toBe(true)
  })

  it('hides superAdminOnly and ownerPermission items unless granted', () => {
    expect(isSidebarChildVisible({ path: 'users', meta: { superAdminOnly: true } }, 'admin', subscriber)).toBe(false)
    expect(isSidebarChildVisible({ path: 'users', meta: { superAdminOnly: true } }, 'admin', superAdmin)).toBe(true)
    expect(isSidebarChildVisible({ path: 'subscriptions', meta: { ownerPermission: 'platform_user_permission' } }, 'admin', subscriber)).toBe(false)
    expect(isSidebarChildVisible({ path: 'subscriptions', meta: { ownerPermission: 'platform_user_permission' } }, 'admin', superAdmin)).toBe(true)
  })

  it('hides common platform routes from workers', () => {
    expect(isCommonSidebarRoute({ name: 'help', meta: {} }, worker)).toBe(false)
    expect(isCommonSidebarRoute({ name: 'Dashboard', meta: {} }, subscriber)).toBe(false)
    expect(isCommonSidebarRoute({ name: 'about', hidden: true, meta: { hidden: true } }, subscriber)).toBe(false)
  })

  it('filters workschd admin nav by admin role', () => {
    expect(workschdAdminNavItems(subscriber).map((i) => i.name)).toEqual(['TeamManage', 'ShopManage', 'TaskManage'])
    expect(workschdAdminNavItems(superAdmin).map((i) => i.name)).toContain('AdminDashboard')
  })
})
