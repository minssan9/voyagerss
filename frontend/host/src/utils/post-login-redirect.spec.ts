import { describe, expect, it } from 'vitest'
import { rememberPostLoginRedirect, safeRedirect, takePostLoginRedirect } from './post-login-redirect'

describe('post-login redirect', () => {
  it('only allows same-site paths', () => {
    expect(safeRedirect('/?checkout=membership#subscribe')).toBe('/?checkout=membership#subscribe')
    expect(safeRedirect('//evil.com')).toBe('')
    expect(safeRedirect('https://evil.com')).toBe('')
    expect(safeRedirect(undefined)).toBe('')
  })

  it('is consumed once', () => {
    rememberPostLoginRedirect('/account/billing')
    expect(takePostLoginRedirect()).toBe('/account/billing')
    expect(takePostLoginRedirect()).toBe('')
  })
})
