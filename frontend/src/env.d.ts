/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

import 'vue-router'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    roles?: string[]
    public?: boolean
    adminAuth?: boolean
    loginPath?: string
    hidden?: boolean
    icon?: string
    title?: string
    titleKey?: string
    descriptionKey?: string
    tabTitle?: string
    description?: string
    layout?: 'default' | 'blank' | 'minimal'
    project?: string
    surface?: 'admin' | 'worker'
    mobile?: boolean
    workerNav?: boolean
    rbacPermission?: string
    ownerPermission?: string
    requiresModule?: string
    superAdminOnly?: boolean
    requiresSuperAdmin?: boolean
  }
}
