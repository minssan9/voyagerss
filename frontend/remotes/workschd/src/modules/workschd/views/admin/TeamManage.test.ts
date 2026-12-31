import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import { Screen } from 'quasar'
import TeamManage from './TeamManage.vue'
import apiTeam from '@/modules/workschd/api/api-team'

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/workschd/admin/team', name: 'TeamManage', query: {} }),
  useRouter: () => ({ replace: vi.fn().mockResolvedValue(undefined), push: vi.fn() }),
}))

vi.mock('@/stores/common/store_user', () => ({
  useUserStore: () => ({
    user: { accountId: '1', teamId: 10 },
    fetchTeams: vi.fn().mockResolvedValue(undefined),
  }),
}))

vi.mock('@/modules/workschd/api/api-team', () => ({
  default: {
    getTeams: vi.fn(),
    getTeamMembers: vi.fn(),
    deleteTeam: vi.fn(),
    generateInviteLink: vi.fn(),
  },
}))

vi.mock('@/modules/workschd/components/WorkschdPage.vue', () => ({
  default: {
    name: 'WorkschdPage',
    props: ['title', 'subtitle', 'testId'],
    template: '<div class="workschd-page"><h1>{{ title }}</h1><slot name="actions" /><slot /></div>',
  },
}))

vi.mock('@/modules/workschd/components/dialog/TeamRegistrationDialog.vue', () => ({
  default: {
    name: 'TeamRegistrationDialog',
    props: ['modelValue', 'team'],
    template: '<div class="team-form-dialog-mock" :data-team-id="team?.id || \'\'"></div>',
  },
}))

vi.mock('@/modules/workschd/components/dialog/TeamApproveDialog.vue', () => ({
  default: { name: 'TeamApproveDialog', template: '<div class="team-approve-mock"></div>' },
}))

vi.mock('@/modules/workschd/components/team/TeamManageShop.vue', () => ({
  default: { name: 'TeamManageShop', template: '<div class="team-shop-mock"></div>' },
}))

vi.mock('@/modules/workschd/components/team/TeamManageScheduleConfig.vue', () => ({
  default: { name: 'TeamManageScheduleConfig', template: '<div class="team-schedule-mock"></div>' },
}))

vi.mock('@/modules/workschd/components/team/TeamMembers.vue', () => ({
  default: {
    name: 'TeamMembers',
    props: ['teamId', 'members'],
    template: '<div class="team-members-mock">{{ members?.length }}</div>',
  },
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { value: 'ko' },
  }),
  createI18n: () => ({
    global: { t: (key: string) => key, locale: { value: 'ko' } },
    install: () => {},
  }),
}))

describe('TeamManage.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()

    ;(apiTeam.getTeams as any).mockResolvedValue({
      data: {
        content: [
          { id: 10, name: 'Incheon Alpha', region: 'Incheon', scheduleType: 'Weekly', memberCount: 4, joinRequests: [] },
        ],
        totalElements: 1,
      },
    })
    ;(apiTeam.getTeamMembers as any).mockResolvedValue({
      data: {
        content: [
          { id: 1, accountId: 5, username: 'leader', email: 'leader@test.com', role: 'LEADER', joinedAt: '2026-12-01T00:00:00Z' },
        ],
        totalElements: 1,
      },
    })
    ;(apiTeam.deleteTeam as any).mockResolvedValue({ data: { result: 'SUCCESS' } })
    window.innerWidth = 390
    window.dispatchEvent(new Event('resize'))
    Screen.lt.md = true
    Screen.lt.sm = true
  })

  it('renders mobile team cards and loads team members when a card is selected', async () => {
    const wrapper = mount(TeamManage, {
      global: {
        stubs: {
          Pagination: true,
        },
      },
    })

    await flushPromises()
    expect(wrapper.text()).toContain('Incheon Alpha')
    expect(wrapper.text()).toContain('Incheon')

    await wrapper.get('.workschd-mobile-card').trigger('click')
    await flushPromises()

    expect(apiTeam.getTeamMembers).toHaveBeenCalledWith(10, expect.objectContaining({ page: 0, size: 10 }))
    expect(wrapper.find('.team-members-mock').exists()).toBe(true)
  })
})
