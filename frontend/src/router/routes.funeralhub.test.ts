import { describe, expect, it } from 'vitest'
import '@/stores/common/store_user'
import { routes } from '@/router/routes'

function findRouteByName(name: string) {
  return routes.find((route) => route.name === name)
}

function findRouteByPath(path: string) {
  return routes.find((route) => route.path === path)
}

describe('service landing routes', () => {
  it('does not register /sangjo or SangjoLanding', () => {
    expect(findRouteByPath('/sangjo')).toBeUndefined()
    expect(findRouteByName('SangjoLanding')).toBeUndefined()
  })

  it('serves FuneralHubLanding at /funeralhub without product props', () => {
    const funeralHub = findRouteByName('FuneralHubLanding')
    expect(funeralHub?.path).toBe('/funeralhub')
    expect(funeralHub?.props).toBeUndefined()
    expect(funeralHub?.meta?.public).toBe(true)
  })
})
