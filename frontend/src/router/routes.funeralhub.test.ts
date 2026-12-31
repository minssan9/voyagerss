import { describe, expect, it } from 'vitest'
import '@/stores/common/store_user'
import { routes } from '@/router/routes'

function findRouteByName(name: string) {
  return routes.find((route) => route.name === name)
}

describe('service landing routes', () => {
  it('redirects SangjoLanding to /funeralhub', () => {
    const sangjo = findRouteByName('SangjoLanding')
    expect(sangjo).toBeDefined()
    expect(sangjo?.path).toBe('/sangjo')
    expect(sangjo?.redirect).toBe('/funeralhub')
    expect(sangjo?.meta?.public).toBe(true)
    expect(sangjo?.meta?.hidden).toBe(true)
  })

  it('serves FuneralHubLanding at /funeralhub without product props', () => {
    const funeralHub = findRouteByName('FuneralHubLanding')
    expect(funeralHub?.path).toBe('/funeralhub')
    expect(funeralHub?.props).toBeUndefined()
    expect(funeralHub?.meta?.public).toBe(true)
  })
})