import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { Quasar } from 'quasar'
import WorkAgenda from './WorkAgenda.vue'
import taskApi from '@/modules/workschd/api/api-task'

vi.mock('@/modules/workschd/api/api-task', () => ({
  default: {
    fetchAgenda: vi.fn(),
    approveJoinRequest: vi.fn(),
    rejectJoinRequest: vi.fn(),
    checkIn: vi.fn(),
    checkOut: vi.fn(),
  },
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn().mockResolvedValue(undefined) }),
}))

vi.mock('@/stores/common/store_user', () => ({
  useUserStore: () => ({ accountId: 42 }),
}))

describe('WorkAgenda', () => {
  beforeEach(() => {
    vi.mocked(taskApi.fetchAgenda).mockReset()
    vi.mocked(taskApi.approveJoinRequest).mockReset()
  })

  it('shows pending section and reloads after approve', async () => {
    vi.mocked(taskApi.fetchAgenda)
      .mockResolvedValueOnce({
        data: {
          tasks: [
            {
              id: 1,
              title: 'A',
              startDateTime: new Date().toISOString(),
              endDateTime: new Date().toISOString(),
              status: 'OPEN',
              workerCount: 2,
              currentWorkerCount: 0,
              canManage: true,
              taskEmployees: [
                {
                  id: 9,
                  accountId: 1,
                  status: 'PENDING',
                  account: { username: 'Kim' },
                },
              ],
            },
          ],
        },
      } as any)
      .mockResolvedValueOnce({ data: { tasks: [] } } as any)

    const wrapper = mount(WorkAgenda, {
      global: { plugins: [Quasar] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('agenda.pendingTitle')
    await wrapper.find('.work-agenda__btn').trigger('click')
    await flushPromises()

    expect(taskApi.approveJoinRequest).toHaveBeenCalled()
    expect(taskApi.fetchAgenda).toHaveBeenCalledTimes(2)
  })

  it('shows own check-in button for approved row', async () => {
    vi.mocked(taskApi.fetchAgenda).mockResolvedValue({
      data: {
        tasks: [
          {
            id: 2,
            title: 'B',
            startDateTime: new Date().toISOString(),
            endDateTime: new Date().toISOString(),
            status: 'OPEN',
            workerCount: 1,
            canManage: false,
            shop: { name: 'Shop' },
            taskEmployees: [
              {
                id: 5,
                accountId: 42,
                status: 'APPROVED',
              },
            ],
          },
        ],
      },
    } as any)

    const wrapper = mount(WorkAgenda, {
      global: { plugins: [Quasar] },
    })
    await flushPromises()

    expect(wrapper.find('.work-agenda__btn--full').exists()).toBe(true)
  })
})