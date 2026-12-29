<template>
  <div class="team-schedule" data-testid="team-schedule-config">
    <q-banner dense rounded class="q-mb-md workschd-info-banner">
      <template #avatar>
        <q-icon name="info" color="primary" />
      </template>
      {{ t('team.accountWorkHour.perRoomStaffNotice') }}
    </q-banner>

    <div class="row q-col-gutter-md">
      <!-- Maximum Off Days Per Month Section -->
      <div class="col-12 col-md-7">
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
      <div class="col-12 col-md-5">
        <div class="workschd-section-block">
          <div class="workschd-section-title">
            <q-icon name="tune" size="18px" color="primary" />
            {{ t('team.accountWorkHour.additionalOptions') }}
          </div>
          <div class="row q-col-gutter-md">
            <div class="col-12">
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
            <div class="col-12">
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
import { months } from '@/modules/workschd/api/api-account-schedule'
import {
  apiTeamSchedule,
  MonthConfig,
  defaultMaxOffDaysPerMonth,
  defaultAdditionalOptions
} from '@/modules/workschd/api/api-team-schedule'

const props = defineProps<{
  teamId: number
}>()

const { t } = useI18n()
const $q = useQuasar()
const isSaving = ref(false)

function monthLabel(month: { value: number; label: string }): string {
  const key = `months.m${month.value}`
  const translated = t(key)
  return translated === key ? month.label : translated
}

const maxOffDaysPerMonth = ref<MonthConfig>({ ...defaultMaxOffDaysPerMonth })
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
      maxOffDaysPerMonth.value = { ...defaultMaxOffDaysPerMonth, ...(data.maxOffDaysPerMonth || {}) }
      const opts = data.additionalOptions || defaultAdditionalOptions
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
      maxOffDaysPerMonth: maxOffDaysPerMonth.value,
      additionalOptions: {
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
    maxOffDaysPerMonth.value = { ...defaultMaxOffDaysPerMonth }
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
