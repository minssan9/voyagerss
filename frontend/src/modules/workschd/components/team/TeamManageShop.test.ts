import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { Screen } from 'quasar'
import TeamManageShop from './TeamManageShop.vue'
import apiTeamShop from '@/modules/workschd/api/api-team-shop'

vi.mock('@/modules/workschd/api/api-team-shop', () => ({
  default: {
    getShopsByTeamId: vi.fn(),
    createShop: vi.fn(),
    updateShop: vi.fn(),
    deleteShop: vi.fn(),
  },
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, locale: { value: 'ko' } }),
}))

describe('TeamManageShop.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Screen.lt.md = true
    Screen.lt.sm = true
    ;(apiTeamShop.getShopsByTeamId as any).mockResolvedValue({
      data: [
        {
          id: 11,
          teamId: 1,
          name: 'Gil Hospital Hall',
          district: 'Namdong-gu',
          address: '774 Namdong-daero',
          phone: '032-460-3444',
          capacity: 12,
          status: 'ACTIVE',
        },
      ],
    })
  })

  it('renders mobile shop cards with district, address, phone, and capacity', async () => {
    const wrapper = mount(TeamManageShop, {
      props: { teamId: 1 },
    })

    await flushPromises()
    expect(apiTeamShop.getShopsByTeamId).toHaveBeenCalledWith(1)
    expect(wrapper.text()).toContain('Gil Hospital Hall')
    expect(wrapper.text()).toContain('Namdong-gu')
    expect(wrapper.text()).toContain('032-460-3444')
    expect(wrapper.text()).toContain('12')
  })
})
