<template>
  <div class="team-schedule" data-testid="team-schedule-config">
    <div class="row q-col-gutter-md">
      <!-- Minimum Staff Per Day Section -->
      <div class="col-12 col-md-6">
        <div class="workschd-section-block">
          <div class="workschd-section-title">
            <q-icon name="event" size="18px" color="primary" />
            {{ t('team.accountWorkHour.minStaffTitle') }}
          </div>
          <div class="row q-col-gutter-sm">
            <div v-for="day in daysOfWeek" :key="day.value" class="col-6">
              <q-input
                v-model.number="minStaffPerDay[day.value]"
                :label="dayLabel(day)"
                type="number"
                inputmode="numeric"
                outlined
                dense
                min="0"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Maximum Off Days Per Month Section -->
      <div class="col-12 col-md-6">
        <div class="workschd-section-block">
          <div class="workschd-section-title">
            <q-icon name="calendar_month" size="18px" color="primary" />
            {{ t('team.accountWorkHour.maxOffDaysTitle') }}
          </div>
          <div class="row q-col-gutter-sm">
            <div v-for="month in months" :key="month.value" class="col-4 col-sm-3 col-md-4">
              <q-input
                v-model.number="maxOffDaysPerMonth[month.value]"
                :label="monthLabel(month)"
                type="number"
                inputmode="numeric"
                outlined
                dense
                min="0"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Additional Configuration Options -->
      <div class="col-12">
        <div class="workschd-section-block">
          <div class="workschd-section-title">
            <q-icon name="tune" size="18px" color="primary" />
            {{ t('team.accountWorkHour.additionalOptions') }}
          </div>
          <div class="row q-col-gutter-md">
            <div class="col-12 col-sm-6">
              <q-toggle
                v-model="allowWeekendWork"
                :label="t('team.accountWorkHour.allowWeekendWork')"
              />
            </div>
            <div class="col-12 col-sm-6">
              <q-toggle
                v-model="enforceMinimumRest"
                :label="t('team.accountWorkHour.enforceMinimumRest')"
              />
            </div>
            <div class="col-12 col-sm-6">
              <q-input
                v-model.number="maxConsecutiveWorkDays"
                :label="t('team.accountWorkHour.maxConsecutiveWorkDays')"
                type="number"
                inputmode="numeric"
                outlined
                dense
                min="1"
                max="14"
              />
            </div>
            <div class="col-12 col-sm-6">
              <q-select
                v-model="scheduleGenerationFrequency"
                :options="scheduleFrequencyOptions"
                :label="t('team.accountWorkHour.generationFrequency')"
                outlined
                dense
                emit-value
                map-options
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="workschd-sticky-bar">
      <q-btn
        :label="t('common.reset')"
        color="grey-7"
        flat
        no-caps
        icon="restart_alt"
        @click="resetConfiguration"
      />
      <q-btn
        :label="t('team.accountWorkHour.saveConfig')"
        color="primary"
        unelevated
        no-caps
        icon="save"
        :loading="isSaving"
        @click="saveConfiguration"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { daysOfWeek, months } from '@/modules/workschd/api/api-account-schedule'
import {
  apiTeamSchedule,
  DayConfig,
  MonthConfig,
  defaultMinStaffPerDay,
  defaultMaxOffDaysPerMonth,
  defaultAdditionalOptions
} from '@/modules/workschd/api/api-team-schedule'

const props = defineProps<{
  teamId: number
}>()

const { t, locale } = useI18n()
const $q = useQuasar()
const isSaving = ref(false)

function dayLabel(day: { value: string; label: string }): string {
  const key = `days.${day.value.toLowerCase()}`
  const translated = t(key)
  return translated === key ? day.label : translated
}

function monthLabel(month: { value: number; label: string }): string {
  return locale.value === 'ko' ? `${month.value}월` : month.label
}

const minStaffPerDay = ref<DayConfig>({ ...defaultMinStaffPerDay })
const maxOffDaysPerMonth = ref<MonthConfig>({ ...defaultMaxOffDaysPerMonth })
const allowWeekendWork = ref(defaultAdditionalOptions.allowWeekendWork)
const enforceMinimumRest = ref(defaultAdditionalOptions.enforceMinimumRest)
const maxConsecutiveWorkDays = ref(defaultAdditionalOptions.maxConsecutiveWorkDays)
const scheduleGenerationFrequency = ref(defaultAdditionalOptions.scheduleGenerationFrequency)

const scheduleFrequencyOptions = computed(() => [
  { label: t('team.accountWorkHour.frequency.weekly'), value: 'WEEKLY' },
  { label: t('team.accountWorkHour.frequency.biweekly'), value: 'BIWEEKLY' },
  { label: t('team.accountWorkHour.frequency.monthly'), value: 'MONTHLY' }
])

async function fetchScheduleConfig() {
  try {
    const { data } = await apiTeamSchedule.getTeamScheduleConfig(props.teamId)
    if (data) {
      minStaffPerDay.value = { ...defaultMinStaffPerDay, ...(data.minStaffPerDay || {}) }
      maxOffDaysPerMonth.value = { ...defaultMaxOffDaysPerMonth, ...(data.maxOffDaysPerMonth || {}) }
      const opts = data.additionalOptions || defaultAdditionalOptions
      allowWeekendWork.value = opts.allowWeekendWork ?? defaultAdditionalOptions.allowWeekendWork
      enforceMinimumRest.value = opts.enforceMinimumRest ?? defaultAdditionalOptions.enforceMinimumRest
      maxConsecutiveWorkDays.value = opts.maxConsecutiveWorkDays ?? defaultAdditionalOptions.maxConsecutiveWorkDays
      scheduleGenerationFrequency.value = opts.scheduleGenerationFrequency ?? defaultAdditionalOptions.scheduleGenerationFrequency
    }
  } catch {
    $q.notify({ type: 'negative', message: t('team.accountWorkHour.fetchError') })
  }
}

async function saveConfiguration() {
  isSaving.value = true
  try {
    await apiTeamSchedule.saveTeamScheduleConfig(props.teamId, {
      minStaffPerDay: minStaffPerDay.value,
      maxOffDaysPerMonth: maxOffDaysPerMonth.value,
      additionalOptions: {
        allowWeekendWork: allowWeekendWork.value,
        enforceMinimumRest: enforceMinimumRest.value,
        maxConsecutiveWorkDays: Number(maxConsecutiveWorkDays.value) || 5,
        scheduleGenerationFrequency: scheduleGenerationFrequency.value
      }
    })
    $q.notify({ type: 'positive', message: t('team.accountWorkHour.saveSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('team.accountWorkHour.saveError') })
  } finally {
    isSaving.value = false
  }
}

function resetConfiguration() {
  $q.dialog({
    title: t('team.accountWorkHour.resetConfirmTitle'),
    message: t('team.accountWorkHour.resetConfirmMessage'),
    cancel: true,
    persistent: true
  }).onOk(() => {
    minStaffPerDay.value = { ...defaultMinStaffPerDay }
    maxOffDaysPerMonth.value = { ...defaultMaxOffDaysPerMonth }
    allowWeekendWork.value = defaultAdditionalOptions.allowWeekendWork
    enforceMinimumRest.value = defaultAdditionalOptions.enforceMinimumRest
    maxConsecutiveWorkDays.value = defaultAdditionalOptions.maxConsecutiveWorkDays
    scheduleGenerationFrequency.value = defaultAdditionalOptions.scheduleGenerationFrequency
    $q.notify({ type: 'info', message: t('team.accountWorkHour.resetSuccess') })
  })
}

watch(() => props.teamId, () => {
  void fetchScheduleConfig()
})

onMounted(() => {
  void fetchScheduleConfig()
})
</script>
