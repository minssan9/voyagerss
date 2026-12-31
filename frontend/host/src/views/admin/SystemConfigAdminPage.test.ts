import { describe, expect, it } from 'vitest'
import { fetchConfigCatalog } from '@/api/system/api-system-config'

describe('system config API lives on the host', () => {
  it('exports catalog loading for host admin screens', () => {
    expect(typeof fetchConfigCatalog).toBe('function')
  })
})
