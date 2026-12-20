import { describe, expect, it } from 'vitest'
import { hasOwnerPermission, postLoginPath } from './owner-permissions'

describe('postLoginPath', () => {
  it('defaults to /platform', () => {
    expect(postLoginPath(undefined)).toBe('/platform')
    expect(postLoginPath('https://evil.example')).toBe('/platform')
  })

  it('keeps same-site redirect', () => {
    expect(postLoginPath('/dashboard')).toBe('/dashboard')
  })
})

describe('hasOwnerPermission', () => {
  it('requires workschd_tasks_admin for the same-page admin action', () => {
    expect(hasOwnerPermission(['workschd_tasks'], 'workschd_tasks_admin')).toBe(false)
    expect(hasOwnerPermission(['workschd_tasks', 'workschd_tasks_admin'], 'workschd_tasks_admin')).toBe(true)
  })
})
