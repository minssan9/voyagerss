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
        maxOffDaysPerMonth: { 1: 5, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4, 7: 4, 8: 4, 9: 4, 10: 4, 11: 4, 12: 6 },
        additionalOptions: {
          maxConsecutiveWorkDays: 6,
          scheduleGenerationFrequency: 'WEEKLY',
        },
      },
    })
    ;(apiTeamSchedule.saveTeamScheduleConfig as any).mockResolvedValue({ data: { saved: true } })
  })

  it('renders 12 months and additional options without daily min staff, weekend, or rest toggles, and saves config', async () => {
    const wrapper = mount(TeamManageScheduleConfig, {
      props: { teamId: 7 },
    })

    await flushPromises()
    expect(apiTeamSchedule.getTeamScheduleConfig).toHaveBeenCalledWith(7)

    // Verify 12 months + maxConsecutiveWorkDays numeric inputs exist (13 total)
    const numberInputs = wrapper.findAll('input[type="number"]')
    expect(numberInputs.length).toBe(13)
    expect((numberInputs[0].element as HTMLInputElement).value).toBe('5')
    expect((numberInputs[12].element as HTMLInputElement).value).toBe('6')
    expect(wrapper.text()).not.toContain('team.accountWorkHour.minStaffTitle')
    expect(wrapper.text()).not.toContain('team.accountWorkHour.allowWeekendWork')
    expect(wrapper.text()).not.toContain('team.accountWorkHour.enforceMinimumRest')

    const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('team.accountWorkHour.saveConfig'))
    expect(saveBtn).toBeTruthy()
    await saveBtn!.trigger('click')
    await flushPromises()

    expect(apiTeamSchedule.saveTeamScheduleConfig).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        additionalOptions: expect.objectContaining({
          maxConsecutiveWorkDays: 6,
          scheduleGenerationFrequency: 'WEEKLY',
        }),
      }),
    )
  })
})
