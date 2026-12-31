import { describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { formFields, formPayload, initialForm } from './admin-form'
import { useUserStore } from '@/stores/common/store_user'
import { decideRouteAccess } from '@/router/route-access'
import { routes } from '@/router/routes'
import type { AdminField } from '@/api/system/api-admin'

const fields: AdminField[] = [
  { name: 'id', createOnly: true, required: true },
  { name: 'count', type: 'int' },
  { name: 'note' },
  { name: 'active', type: 'bool' },
  { name: 'password', type: 'password' },
]

describe('admin form', () => {
  it('makes stored secrets optional on update and parses floats', () => {
    const secret: AdminField[] = [{ name: 'token', type: 'password', required: true }, { name: 'range', type: 'float' }]
    expect(formFields(secret, true)[0].required).toBe(false)
    expect(formPayload(secret, { token: '', range: '1.5' }, true)).toEqual({ range: 1.5 })
  })

  it('omits empty values on create so server defaults apply', () => {
    const form = { ...initialForm(fields), id: 'T1', count: '4' }
    expect(formPayload(fields, form, false)).toEqual({ id: 'T1', count: 4 })
  })

  it('clears emptied fields on update and never echoes passwords', () => {
    const form = initialForm(fields, { id: 'T1', count: 2, note: null, active: true, password: '********' })
    expect(form.password).toBe('')
    expect(formPayload(fields, form, true)).toEqual({ count: 2, note: null, active: true })
  })
})

describe('super admin shell access', () => {
  it('does not treat a super admin as a worker', () => {
    setActivePinia(createPinia())
    const store = useUserStore()
    store.user.accountRoles = [{ roleType: 'USER' }] as any
    store.rbacProfile = { userId: 'u', roles: [], pages: [], modules: ['workschd'], isAdmin: true, isSuperAdmin: true }
    expect(store.isWorker).toBe(false)
    store.rbacProfile = { ...store.rbacProfile, isSuperAdmin: false }
    expect(store.isWorker).toBe(true)
  })

  it('lets a super admin open admin pages without the legacy page permission', () => {
    const decision = decideRouteAccess({
      path: '/admin/config',
      fullPath: '/admin/config',
      whiteList: [],
      matched: [{ meta: { requiresAuth: true, superAdminOnly: true, rbacPermission: 'workschd:page:admin-config' } }],
      storeAccessToken: 't',
      cookieAccessToken: null,
      accountRoles: [],
      rbacIsSuperAdmin: true,
      rbacPagePermissions: ['other'],
    })
    expect(decision).toEqual({ action: 'allow' })
  })

  it('uses the shared layout for every authenticated top-level page', () => {
    expect(routes.filter((route) => !route.meta?.public && route.meta?.layout === 'blank')).toEqual([])
  })
})
