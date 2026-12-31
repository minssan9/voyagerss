import { describe, expect, it } from 'vitest'
import investRoutes from './routes'
import { decideRouteAccess, landingPath } from '@/router/route-access'

describe('invest module routes', () => {
  it('registers /invest landing, /invest/dashboard, and /invest/indicators', () => {
    const root = investRoutes[0]
    expect(root.path).toBe('/invest')
    expect(root.meta?.project).toBe('invest')
    expect(root.meta?.requiresModule).toBe('invest')

    const childNames = (root.children ?? []).map((c) => c.name)
    expect(childNames).toEqual(['invest-home', 'invest-dashboard', 'invest-indicators'])
    expect(landingPath(['invest'])).toBe('/invest')
  })

  it('allows guests on /invest and /invest/dashboard while requiring auth for /invest/indicators', () => {
    const root = investRoutes[0]
    const home = root.children![0]
    const dashboard = root.children![1]
    const indicators = root.children![2]

    expect(
      decideRouteAccess({
        path: '/invest',
        fullPath: '/invest',
        whiteList: [],
        matched: [root as any, home as any],
        storeAccessToken: null,
        cookieAccessToken: null,
        accountRoles: null,
      }),
    ).toEqual({ action: 'allow' })

    expect(
      decideRouteAccess({
        path: '/invest/dashboard',
        fullPath: '/invest/dashboard',
        whiteList: [],
        matched: [root as any, dashboard as any],
        storeAccessToken: null,
        cookieAccessToken: null,
        accountRoles: null,
      }),
    ).toEqual({ action: 'allow' })

    expect(
      decideRouteAccess({
        path: '/invest/indicators',
        fullPath: '/invest/indicators',
        whiteList: [],
        matched: [root as any, indicators as any],
        storeAccessToken: null,
        cookieAccessToken: null,
        accountRoles: null,
      }),
    ).toEqual({
      action: 'redirect',
      path: '/401',
      query: { redirect: '/invest/indicators', login: '/login' },
    })
  })
})
