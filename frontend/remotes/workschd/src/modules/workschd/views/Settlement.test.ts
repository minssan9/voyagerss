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
    leftAt: '2025-12-22T18:45:00',
    minutes: 585,
    overtimeMinutes: 45,
    billableOvertimeMinutes: 30,
    dailyRate: 150000,
    overtimeHourlyRate: 20000,
    overtimeRoundingMode: 'FLOOR_30',
    baseAmount: 150000,
    overtimeAmount: 10000,
    hourlyRate: 20000,
    amount: 160000,
    canEditTime: false,
    ...overrides,
  }
}

describe('Settlement', () => {
  beforeEach(() => {
    vi.mocked(settlementApi.fetchSettlement).mockReset()
    vi.mocked(settlementApi.updateSettlementPay).mockReset()
    vi.mocked(settlementApi.updateSettlementTime).mockReset()
    userStoreMock.user.teamId = null
  })

  it('helper sees no edit, pay or copy buttons and sees daily + overtime pay breakdown', async () => {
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
    expect(wrapper.text()).toContain('150,000')
    expect(wrapper.text()).toContain('10,000')
    expect(wrapper.text()).toContain('160,000')
    expect(wrapper.text()).toContain('settlement.overtimeBreakdown')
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

  it('admin applying bulk daily rate, overtime rate, and CEIL_30 rounding sends all visible ids', async () => {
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

    const dailyInput = wrapper.find('[data-testid=settlement-bulk-daily-rate]')
    const overtimeInput = wrapper.find('[data-testid=settlement-bulk-overtime-rate]')
    await dailyInput.setValue('150000')
    await overtimeInput.setValue('20000')
    await wrapper.find('[data-testid=settlement-bulk-rounding-CEIL_30]').trigger('click')
    await wrapper.find('[data-testid=settlement-apply-all]').trigger('click')
    await flushPromises()

    expect(settlementApi.updateSettlementPay).toHaveBeenCalledWith({
      taskEmployeeIds: [1, 2],
      dailyRate: 150000,
      overtimeHourlyRate: 20000,
      overtimeRoundingMode: 'CEIL_30',
    })
  })

  it('shows pending chip when check-in exists but check-out is missing', async () => {
    vi.mocked(settlementApi.fetchSettlement).mockResolvedValue({
      data: {
        weekStart: '2025-12-22',
        weekEnd: '2025-12-28',
        canEditPay: false,
        rows: [
          sampleRow({
            leftAt: null,
            minutes: null,
            overtimeMinutes: null,
            billableOvertimeMinutes: null,
            baseAmount: null,
            overtimeAmount: null,
            amount: null,
          }),
        ],
      },
    } as any)

    const wrapper = mount(Settlement, { global: { plugins: [Quasar] } })
    await flushPromises()

    expect(wrapper.text()).toContain('settlement.checkedInOnly')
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
