import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import { Quasar } from 'quasar'
import FuneralDetailModal from './FuneralDetailModal.vue'
import taskApi from '@/modules/workschd/api/api-task'
import { useUserStore } from '@/stores/common/store_user'

vi.mock('@/modules/workschd/api/api-task', () => ({
  default: {
    getTaskEmployees: vi.fn(),
    checkIn: vi.fn(),
    checkOut: vi.fn(),
    createTask: vi.fn(),
    createTaskEmployeeRequest: vi.fn(),
    cancelJoinRequest: vi.fn(),
  },
}))

vi.mock('@/modules/workschd/api/api-scraper', () => ({
  default: {
    createManualFuneral: vi.fn(),
    linkFuneralToTask: vi.fn(),
  },
}))

vi.mock('@/modules/workschd/api/api-team-shop', () => ({
  default: {
    getShopsByTeamId: vi.fn(),
  },
}))

vi.mock('./AdminFuneralModal.vue', () => ({
  default: { template: '<div />' },
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

describe('FuneralDetailModal.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const userStore = useUserStore()
    userStore.user.accountId = '2'
    vi.clearAllMocks()
  })

  it('lets an approved worker record check-in and then check-out in one tap', async () => {
    vi.mocked(taskApi.getTaskEmployees).mockResolvedValue({
      data: [{ id: 77, taskId: 10, accountId: 2, status: 'APPROVED', appliedAt: '2026-01-05T08:00:00Z' }],
    } as any)
    vi.mocked(taskApi.checkIn).mockResolvedValue({
      data: { id: 77, joinedAt: '2026-01-05T09:00:00Z' },
    } as any)
    vi.mocked(taskApi.checkOut).mockResolvedValue({
      data: { id: 77, joinedAt: '2026-01-05T09:00:00Z', leftAt: '2026-01-05T18:30:00Z' },
    } as any)

    const wrapper = mount(FuneralDetailModal, {
      props: {
        funeral: {
          id: 1,
          funeralHomeId: 1,
          funeralHomeName: 'Incheon Hall',
          region: 'INCHEON',
          deceasedName: 'Kim',
          taskId: 10,
        } as any,
        isTeamLeader: false,
      },
      global: { plugins: [Quasar] },
    })

    await flushPromises()

    const checkInBtn = wrapper.find('[data-testid=funeral-check-in-btn]')
    expect(checkInBtn.exists()).toBe(true)
    await checkInBtn.trigger('click')
    await flushPromises()

    expect(taskApi.checkIn).toHaveBeenCalledWith(77)

    const checkOutBtn = wrapper.find('[data-testid=funeral-check-out-btn]')
    expect(checkOutBtn.exists()).toBe(true)
    await checkOutBtn.trigger('click')
    await flushPromises()

    expect(taskApi.checkOut).toHaveBeenCalledWith(77)
    expect(wrapper.find('[data-testid=funeral-check-out-btn]').exists()).toBe(false)
  })
})
