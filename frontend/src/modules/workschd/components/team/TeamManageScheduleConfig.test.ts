import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import TeamManageScheduleConfig from './TeamManageScheduleConfig.vue'
import { apiTeamSchedule } from '@/modules/workschd/api/api-team-schedule'

vi.mock('@/modules/workschd/api/api-team-schedule', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/workschd/api/api-team-schedule')>()
  return {
    ...actual,
    apiTeamSchedule: {
      getTeamScheduleConfig: vi.fn(),
      saveTeamScheduleConfig: vi.fn(),
    },
  }
})

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, locale: { value: 'ko' } }),
  createI18n: () => ({ global: { t: (k: string) => k, locale: { value: 'ko' } }, install: () => {} }),
}))

describe('TeamManageScheduleConfig.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(apiTeamSchedule.getTeamScheduleConfig as any).mockResolvedValue({
      data: {
        minStaffPerDay: { MONDAY: 3, TUESDAY: 2, WEDNESDAY: 2, THURSDAY: 2, FRIDAY: 4, SATURDAY: 5, SUNDAY: 5 },
        maxOffDaysPerMonth: { 1: 5, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4, 7: 4, 8: 4, 9: 4, 10: 4, 11: 4, 12: 6 },
        additionalOptions: {
          allowWeekendWork: false,
          enforceMinimumRest: true,
          maxConsecutiveWorkDays: 6,
          scheduleGenerationFrequency: 'WEEKLY',
        },
      },
    })
    ;(apiTeamSchedule.saveTeamScheduleConfig as any).mockResolvedValue({ data: { saved: true } })
  })

  it('renders 7 days and 12 months, hydrates fetched options, and saves updated config', async () => {
    const wrapper = mount(TeamManageScheduleConfig, {
      props: { teamId: 7 },
    })

    await flushPromises()
    expect(apiTeamSchedule.getTeamScheduleConfig).toHaveBeenCalledWith(7)

    // Verify all 7 days + 12 months + maxConsecutiveWorkDays numeric inputs exist (20 total)
    const numberInputs = wrapper.findAll('input[type="number"]')
    expect(numberInputs.length).toBe(20)
    expect((numberInputs[0].element as HTMLInputElement).value).toBe('3')
    expect((numberInputs[19].element as HTMLInputElement).value).toBe('6')

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('team.accountWorkHour.saveConfig'))
    expect(saveBtn).toBeTruthy()
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(apiTeamSchedule.saveTeamScheduleConfig).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        additionalOptions: expect.objectContaining({
          allowWeekendWork: false,
          maxConsecutiveWorkDays: 6,
          scheduleGenerationFrequency: 'WEEKLY',
        }),
      }),
    )
  })
})
