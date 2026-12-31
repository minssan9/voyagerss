import type { RouteRecordRaw } from 'vue-router'
import routes from '@/modules/workschd/router/routes'

export interface RemoteMenuItem {
  name: string
  path: string
  labelKey: string
  icon?: string
  surface?: 'admin' | 'worker'
  workerNav?: boolean
  roles?: string[]
  ownerPermission?: string
  adminOnly?: boolean
  hidden?: boolean
  children?: RemoteMenuItem[]
}

export interface RemoteManifest {
  id: 'workschd'
  requiredModule: 'workschd'
  routes: RouteRecordRaw[]
  menuTree: RemoteMenuItem[]
}

const menuTree: RemoteMenuItem[] = [
  { name: 'workschd-home', path: '/workschd', labelKey: 'routes.workschdHome', icon: 'home' },
  { name: 'TaskListMobile', path: '/workschd/m/tasks', labelKey: 'routes.myTasks', icon: 'work', surface: 'worker', workerNav: true, ownerPermission: 'workschd_tasks' },
  { name: 'WorkschdSettlement', path: '/workschd/settlement', labelKey: 'routes.settlement', icon: 'payments', surface: 'worker', workerNav: true, ownerPermission: 'workschd_tasks' },
  { name: 'FuneralBoard', path: '/workschd/m/board', labelKey: 'routes.funeralBoard', icon: 'event_note', surface: 'worker', workerNav: true, ownerPermission: 'workschd_funeral' },
  { name: 'AdminDashboard', path: '/workschd/admin/dashboard', labelKey: 'routes.adminDashboard', icon: 'dashboard', surface: 'admin', adminOnly: true },
  { name: 'TeamManage', path: '/workschd/admin/team', labelKey: 'routes.teamManage', icon: 'manage_accounts', surface: 'admin' },
  { name: 'ShopManage', path: '/workschd/admin/shops', labelKey: 'routes.shopManage', icon: 'store', surface: 'admin' },
  { name: 'TaskManage', path: '/workschd/admin/tasks', labelKey: 'routes.taskManage', icon: 'list', surface: 'admin', ownerPermission: 'workschd_tasks_admin' },
  { name: 'WorkschdSettings', path: '/workschd/admin/settings', labelKey: 'routes.workschdSettings', icon: 'tune', surface: 'admin', adminOnly: true },
]

export function getManifest(): RemoteManifest {
  return {
    id: 'workschd',
    requiredModule: 'workschd',
    routes,
    menuTree,
  }
}

export default getManifest()
