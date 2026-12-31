import { createRouter, createWebHistory, type RouteRecordRaw, type Router } from 'vue-router'
import { setupRouterGuards } from './permission'
import { Loading } from 'quasar'
import { routes } from './routes'
import type { RemoteManifest } from '@/federation/workschd-manifest'

let current: Router | null = null

function attachWorkschdRoutes(manifest: RemoteManifest) {
  const parent = routes.find((route) => route.name === 'Workschd')
  if (!parent) return
  const hostChildren = (parent.children ?? []).filter((child) => child.name === 'WorkschdAuthCallback')
  parent.children = [...manifest.routes, ...hostChildren]
}

export async function loadWorkschdManifest(): Promise<RemoteManifest | null> {
  try {
    const remote = await import('workschd/manifest')
    return typeof remote.getManifest === 'function' ? remote.getManifest() : remote.default
  } catch (error) {
    console.error('Failed to load workschd remote manifest', error)
    return null
  }
}

export async function createAppRouter(): Promise<Router> {
  const manifest = await loadWorkschdManifest()
  if (manifest) attachWorkschdRoutes(manifest)

  current = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: routes as RouteRecordRaw[],
  })

  setupRouterGuards(current)
  current.onError(() => {
    Loading.hide()
  })
  return current
}

const router = new Proxy({} as Router, {
  get(_target, prop, receiver) {
    if (!current) throw new Error('Router is not ready')
    const value = Reflect.get(current, prop, receiver)
    return typeof value === 'function' ? value.bind(current) : value
  },
})

export default router
