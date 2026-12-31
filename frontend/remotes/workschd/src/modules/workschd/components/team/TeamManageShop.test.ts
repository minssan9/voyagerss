import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { Screen } from 'quasar'
import TeamManageShop from './TeamManageShop.vue'
import apiTeamShop from '@/modules/workschd/api/api-team-shop'

vi.mock('@/modules/workschd/api/api-team-shop', () => ({
  default: {
    getShopsByTeamId: vi.fn(),
    fetchShops: vi.fn(),
    createShop: vi.fn(),
    updateShop: vi.fn(),
    linkShopToTeam: vi.fn(),
    unlinkShopFromTeam: vi.fn(),
    deleteShop: vi.fn(),
  },
}))

vi.mock('@/modules/workschd/api/api-team', () => ({
  default: {
    getTeams: vi.fn().mockResolvedValue({ data: { content: [] } }),
  },
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, locale: { value: 'ko' } }),
  createI18n: () => ({ global: { t: (k: string) => k, locale: { value: 'ko' } }, install: () => {} }),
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
          teamIds: [1],
          name: 'Gil Hospital Hall',
          district: 'Namdong-gu',
          address: '774 Namdong-daero',
          phone: '032-460-3444',
          capacity: 12,
          status: 'ACTIVE',
        },
      ],
    })
    ;(apiTeamShop.fetchShops as any).mockResolvedValue({ data: [] })
  })

  it('renders mobile shop cards with district, address, phone, capacity, and N:N link button', async () => {
    const wrapper = mount(TeamManageShop, {
      props: { teamId: 1 },
    })

    await flushPromises()
    expect(apiTeamShop.getShopsByTeamId).toHaveBeenCalledWith(1)
    expect(wrapper.text()).toContain('Gil Hospital Hall')
    expect(wrapper.text()).toContain('Namdong-gu')
    expect(wrapper.text()).toContain('032-460-3444')
    expect(wrapper.text()).toContain('12')
    expect(wrapper.text()).toContain('team.shop.linkExisting')
    expect(wrapper.html()).toContain('team.shop.unlink')
  })
})
