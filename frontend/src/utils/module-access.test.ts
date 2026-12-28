import { describe, expect, it } from 'vitest'
import { canAccessModule, showFullModuleChildren } from './module-access'

const user = (modules: string[], extra: { isWorker?: boolean; isSuperAdmin?: boolean } = {}) => ({
  isWorker: extra.isWorker ?? false,
  rbacProfile: { isAdmin: true, isSuperAdmin: extra.isSuperAdmin ?? false, modules },
})

describe('module-access', () => {
  it('shows only subscribed modules', () => {
    const account = user(['workschd', 'aviation'])
    expect(['workschd', 'aviation', 'aipr', 'vision'].filter((m) => canAccessModule(account, m)))
      .toEqual(['workschd', 'aviation'])
  })

  it('shows every module to super admins', () => {
    expect(canAccessModule(user([], { isSuperAdmin: true }), 'vision')).toBe(true)
  })

  it('limits workers to workschd', () => {
    const worker = user(['workschd', 'aviation'], { isWorker: true })
    expect(canAccessModule(worker, 'workschd')).toBe(true)
    expect(canAccessModule(worker, 'aviation')).toBe(false)
    expect(showFullModuleChildren(worker, 'workschd')).toBe(false)
  })

  it('shows nothing before the profile loads', () => {
    expect(canAccessModule({ isWorker: false, rbacProfile: null }, 'workschd')).toBe(false)
  })
})
