import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { Quasar } from 'quasar'
import Settlement from './Settlement.vue'
import settlementApi from '@/modules/workschd/api/api-settlement'
import { formatDateKey, mondayOfWeek } from '@/modules/workschd/utils/task-calendar'

vi.mock('@/modules/workschd/api/api-task', () => ({
  toApiDateTime: (v: string) => new Date(v).toISOString(),
}))

vi.mock('@/modules/workschd/api/api-settlement', () => ({
  default: {
    fetchSettlement: vi.fn(),
    updateSettlementTime: vi.fn(),
    updateSettlementPay: vi.fn(),
  },
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      if (params) return `${key}:${JSON.stringify(params)}`
      return key
    },
  }),
}))

const userStoreMock = {
  user: { teamId: null as number | null },
}

vi.mock('@/stores/common/store_user', () => ({
  useUserStore: () => userStoreMock,
}))

vi.mock('@/modules/workschd/components/WorkschdPage.vue', () => ({
  default: {
    name: 'WorkschdPage',
    template: '<div><slot name="toolbar" /><slot /></div>',
  },
}))

vi.mock('@/modules/workschd/components/WorkschdScopeBar.vue', () => ({
  default: { template: '<Tool />' },
}))

vi.mock('quasar', async (importOriginal) => {
  const actual = await importOriginal<typeof import('quasar')>()
  return {
    ...actual,
    useQuasar: () => ({
      notify: vi.fn(),
      dialog: () => ({
        onOk: (fn: () => void) => {
          fn()
          return { onOk: () => ({}) }
        },
      }),
    }),
  }
})


function sampleRow(overrides: Record<string, unknown> = {}) {
  return {
    taskEmployeeId: 1,
    accountId: 10,
    name: 'Helper',
    isLeader: false,
    teamId: 1,
    teamName: 'Team',
    taskId: 5,
    taskTitle: 'Task',
    shopName: 'Shop',
    startDateTime: '2025-12-22T09:00:00',
    endDateTime: '2025-12-22T18:00:00',
    joinedAt: '2025-12-22T09:00:00',
    leftAt: '2025-12-22T18:00:00',
    minutes: 540,
    hourlyRate: 10000,
    amount: 90000,
    canEditTime: false,
    ...overrides,
  }
}

describe('Settlement', () => {
  beforeEach(() => {
    vi.mocked(settlementApi.fetchSettlement).mockReset()
    vi.mocked(settlementApi.updateSettlementPay).mockReset()
    userStoreMock.user.teamId = null
  })

  it('helper sees no edit, pay or copy buttons', async () => {
    vi.mocked(settlementApi.fetchSettlement).mockResolvedValue({
      data: {
        weekStart: '2025-12-22',
        weekEnd: '2025-12-28',
        canEditPay: false,
        rows: [sampleRow()],
      },
    } as any)

    const wrapper = mount(Settlement, { global: { plugins: [Quasar] } })
    await flushPromises()

    expect(wrapper.find('[data-testid=settlement-pay-toolbar]').exists()).toBe(false)
    expect(wrapper.find('[data-testid=settlement-edit-time]').exists()).toBe(false)
    expect(wrapper.find('[data-testid=settlement-copy-proof]').exists()).toBe(false)
  })

  it('manager sees time edit and copy but not pay', async () => {
    vi.mocked(settlementApi.fetchSettlement).mockResolvedValue({
      data: {
        weekStart: '2025-12-22',
        weekEnd: '2025-12-28',
        canEditPay: false,
        rows: [sampleRow({ canEditTime: true })],
      },
    } as any)

    const wrapper = mount(Settlement, { global: { plugins: [Quasar] } })
    await flushPromises()

    expect(wrapper.find('[data-testid=settlement-pay-toolbar]').exists()).toBe(false)
    expect(wrapper.find('[data-testid=settlement-edit-time]').exists()).toBe(true)
    expect(wrapper.find('[data-testid=settlement-copy-proof]').exists()).toBe(true)
  })

  it('admin applying a rate sends all visible ids', async () => {
    vi.mocked(settlementApi.fetchSettlement).mockResolvedValue({
      data: {
        weekStart: '2025-12-22',
        weekEnd: '2025-12-28',
        canEditPay: true,
        rows: [
          sampleRow({ taskEmployeeId: 1 }),
          sampleRow({ taskEmployeeId: 2, accountId: 11 }),
        ],
      },
    } as any)
    vi.mocked(settlementApi.updateSettlementPay).mockResolvedValue({ data: {} } as any)

    const wrapper = mount(Settlement, {
      global: { plugins: [Quasar] },
    })
    await flushPromises()

    const rateInput = wrapper.find('.settlement-pay-toolbar__rate input')
    await rateInput.setValue('15000')
    await wrapper.find('[data-testid=settlement-apply-all]').trigger('click')
    await flushPromises()

    expect(settlementApi.updateSettlementPay).toHaveBeenCalledWith({
      taskEmployeeIds: [1, 2],
      hourlyRate: 15000,
    })
  })

  it('week switch requests the correct Monday', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2025-12-24T12:00:00'))

    vi.mocked(settlementApi.fetchSettlement).mockResolvedValue({
      data: { weekStart: '2025-12-22', weekEnd: '2025-12-28', canEditPay: false, rows: [] },
    } as any)

    const wrapper = mount(Settlement, { global: { plugins: [Quasar] } })
    await flushPromises()

    const currentMonday = formatDateKey(mondayOfWeek(new Date('2025-12-24T12:00:00')))
    expect(settlementApi.fetchSettlement).toHaveBeenCalledWith(currentMonday)

    await wrapper.find('[aria-label="settlement.prevWeek"]').trigger('click')
    await flushPromises()

    expect(settlementApi.fetchSettlement).toHaveBeenLastCalledWith('2025-12-15')

    vi.useRealTimers()
  })
})