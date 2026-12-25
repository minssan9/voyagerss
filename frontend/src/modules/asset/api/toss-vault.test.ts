import { beforeEach, describe, expect, it } from 'vitest'
import { tossVault } from './toss-vault'

const creds = { clientId: 'cid-123', clientSecret: 'super-secret-xyz' }

describe('tossVault', () => {
  beforeEach(() => localStorage.clear())

  it('round-trips with the right passphrase and never stores plaintext', async () => {
    await tossVault.save('u1', creds, 'pass-1')
    const raw = localStorage.getItem('voy-toss-vault:u1')!
    expect(raw).not.toContain('super-secret-xyz')
    expect(raw).not.toContain('cid-123')
    expect(await tossVault.load('u1', 'pass-1')).toEqual(creds)
  })

  it('rejects a wrong passphrase', async () => {
    await tossVault.save('u1', creds, 'pass-1')
    await expect(tossVault.load('u1', 'wrong')).rejects.toThrow()
  })

  it('keeps users separate and clears per user', async () => {
    await tossVault.save('u1', creds, 'p')
    expect(tossVault.has('u1')).toBe(true)
    expect(tossVault.has('u2')).toBe(false)
    tossVault.clear('u1')
    expect(tossVault.has('u1')).toBe(false)
  })
})
