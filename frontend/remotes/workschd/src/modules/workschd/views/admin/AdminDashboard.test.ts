import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import { Screen } from 'quasar'
import AdminDashboard from './AdminDashboard.vue'
import apiStatistics from '@/modules/workschd/api/api-statistics'
import apiTeam from '@/modules/workschd/api/api-team'

const pushMock = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock }),
  useRoute: () => ({ path: '/workschd/admin/dashboard', name: 'AdminDashboard', query: {} }),
}))

vi.mock('@/modules/workschd/api/api-statistics', () => ({
  default: {
    getDashboardStatistics: vi.fn(),
  },
}))

vi.mock('@/modules/workschd/api/api-team', () => ({
  default: {
    getTeams: vi.fn(),
  },
}))

vi.mock('@/modules/workschd/api/api-task', () => ({
  default: {
    fetchTasks: vi.fn().mockResolvedValue({ data: { content: [] } }),
  },
}))

vi.mock('@/modules/workschd/components/WorkschdPage.vue', () => ({
  default: {
    name: 'WorkschdPage',
    props: ['title', 'subtitle', 'testId'],
    template: '<div class="workschd-page"><h1>{{ title }}</h1><slot name="actions" /><slot /></div>',
  },
}))

vi.mock('@/stores/common/store_user', () => ({
  useUserStore: () => ({
    user: { accountId: '1', teamId: 1 },
    rbacProfile: { isSuperAdmin: true, roles: [{ code: 'SUPER_ADMIN' }] },
  }),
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

describe('AdminDashboard.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()

    ;(apiStatistics.getDashboardStatistics as any).mockResolvedValue({
      data: {
        totalTasks: 0,
        openTasks: 0,
        closedTasks: 0,
        cancelledTasks: 0,
        totalWorkers: 5,
        activeWorkers: 3,
        totalTeams: 1,
        activeTeams: 1,
        totalNotifications: 0,
        unreadNotifications: 0,
        tasksByStatus: [{ status: 'OPEN', count: 0 }],
        tasksByRegion: [],
        workersByTeam: [],
        recentActivities: [],
      },
    })
    ;(apiTeam.getTeams as any).mockResolvedValue({
      data: {
        content: [
          { id: 42, name: 'Bucheon Core', region: 'Bucheon', memberCount: 7, joinRequests: [] },
        ],
        totalElements: 1,
      },
    })
    window.innerWidth = 390
    window.dispatchEvent(new Event('resize'))
    Screen.lt.md = true
    Screen.lt.sm = true
  })

  it('fetches real teams and navigates to TeamManage with teamId query', async () => {
    const wrapper = mount(AdminDashboard, {
      global: {
        stubs: {
          'router-link': { template: '<a><slot /></a>' },
        },
      },
    })

    await flushPromises()
    expect(apiTeam.getTeams).toHaveBeenCalled()
    expect(wrapper.text()).toContain('Bucheon Core')

    const viewBtn = wrapper.findAll('button').find((b) => b.text().includes('admin.viewTeam'))
    expect(viewBtn).toBeTruthy()
    await viewBtn!.trigger('click')

    expect(pushMock).toHaveBeenCalledWith({ name: 'TeamManage', query: { teamId: '42' } })
  })
})
