import type { RouteRecordRaw } from 'vue-router'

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
