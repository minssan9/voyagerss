import { describe, expect, it } from 'vitest'
import { canAccessModule, isLocalTestAccount, showFullModuleChildren } from './module-access'

describe('module-access', () => {
  it('recognizes local test emails', () => {
    expect(isLocalTestAccount('admin@workschd.test')).toBe(true)
    expect(isLocalTestAccount('member@example.com')).toBe(true)
    expect(isLocalTestAccount('other@example.com')).toBe(false)
  })

  it('lets every test account see aviation', () => {
    const member = {
      email: 'member@example.com',
      isWorker: true,
      rbacProfile: { isAdmin: false, modules: ['workschd'] },
    }
    expect(canAccessModule(member, 'aviation')).toBe(true)
    expect(showFullModuleChildren(member, 'aviation')).toBe(true)
  })

  it('lets super-admins and aviation module holders see aviation', () => {
    expect(
      canAccessModule(
        { email: 'x@y.com', isWorker: false, rbacProfile: { isAdmin: true, isSuperAdmin: true, modules: [] } },
        'aviation',
      ),
    ).toBe(true)
    expect(
      canAccessModule(
        { email: 'x@y.com', isWorker: false, rbacProfile: { isAdmin: true, isSuperAdmin: false, modules: [] } },
        'aviation',
      ),
    ).toBe(false)
    expect(
      canAccessModule(
        { email: 'x@y.com', isWorker: false, rbacProfile: { isAdmin: false, modules: ['aviation'] } },
        'aviation',
      ),
    ).toBe(true)
  })

  it('hides aviation from normal workers without the module', () => {
    expect(
      canAccessModule(
        { email: 'worker@corp.com', isWorker: true, rbacProfile: { isAdmin: false, modules: ['workschd'] } },
        'aviation',
      ),
    ).toBe(false)
  })
})
