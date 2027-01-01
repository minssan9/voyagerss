<template>
  <q-page class="workschd-page workschd-account-schedule">
    <div class="workschd-page__inner">
      <div class="row q-col-gutter-md">
        <!-- Schedule Preferences -->
        <div class="col-12 col-md-6">
          <q-card flat bordered>
            <q-card-section class="bg-primary text-white q-py-sm">
              <div class="text-subtitle1 text-weight-medium">{{ t('accountWorkHour.preferences.title') }}</div>
            </q-card-section>

            <q-card-section>
              <div>
                <div v-for="day in daysOfWeek" :key="day.value" class="workschd-schedule-day-row">
                  <div class="workschd-schedule-day-check">
                    <q-checkbox v-model="daySchedules[day.value].enabled" :label="day.label" dense />
                  </div>

                  <div class="workschd-schedule-day-times">
                    <q-select
                      v-model="daySchedules[day.value].startTime"
                      :label="t('accountWorkHour.preferences.startTime')"
                      :options="timeOptions"
                      :disable="!daySchedules[day.value].enabled"
                      dense
                      outlined
                      options-dense
                      emit-value
                      map-options
                    />
                    <q-select
                      v-model="daySchedules[day.value].endTime"
                      :label="t('accountWorkHour.preferences.endTime')"
                      :options="timeOptions"
                      :disable="!daySchedules[day.value].enabled"
                      dense
                      outlined
                      options-dense
                      emit-value
                      map-options
                    />
                  </div>
                </div>
              </div>

              <div class="row justify-end q-mt-md">
                <q-btn
                  :label="t('accountWorkHour.preferences.save')"
                  color="primary"
                  unelevated
                  no-caps
                  :loading="isSaving"
                  @click="handleScheduleUpdate"
                />
              </div>
            </q-card-section>
          </q-card>
        </div>

        <!-- Schedule Calendar and Grid -->
        <div class="col-12 col-md-6">
          <q-card flat bordered>
            <q-card-section class="bg-negative text-white q-py-sm">
              <div class="text-subtitle1 text-weight-medium">{{ t('accountWorkHour.unavailable.title') }}</div>
            </q-card-section>

            <q-card-section>
              <q-tabs
                v-model="activeTab"
                dense
                active-color="primary"
                indicator-color="primary"
                align="justify"
                narrow-indicator
              >
                <q-tab name="calendar" :label="t('accountWorkHour.view.calendar')" />
                <q-tab name="grid" :label="t('accountWorkHour.view.grid')" />
              </q-tabs>

              <q-separator />

              <q-tab-panels v-model="activeTab" animated class="bg-transparent">
                <q-tab-panel name="calendar" class="q-px-none">
                  <q-date
                    v-model="selectedDates"
                    multiple
                    minimal
                    color="negative"
                    today-btn
                    mask="YYYY-MM-DD"
                    class="full-width"
                  />
                </q-tab-panel>

                <q-tab-panel name="grid" class="q-px-none">
                  <GridDefault
                    :columnDefs="columnDefs"
                    :rowData="gridData"
                    @onCellClicked="onGridCellClicked"
                  />
                </q-tab-panel>
              </q-tab-panels>

              <div class="row justify-end q-mt-md">
                <q-btn
                  :label="t('accountWorkHour.unavailable.save')"
                  color="primary"
                  unelevated
                  no-caps
                  :loading="isSavingDates"
                  @click="handleUnavailableDatesUpdate"
                />
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { format } from 'date-fns'
import { ko } from 'date-fns/locale'
import apiAccountSchedule from '@/api/account/api-account-schedule'
import GridDefault from '@/components/grid/GridDefault.vue'
import type { ColDef } from 'ag-grid-community'
import { useUserStore } from '@/stores/common/store_user'

const { t } = useI18n()
const $q = useQuasar()
const userStore = useUserStore()
const accountId = computed(() => userStore.accountId || '')

interface DayScheduleDto {
  day: string
  enabled: boolean
  startTime: string
  endTime: string
}

interface DateItem {
  date: string
  reason?: string
}

const daySchedules = ref<Record<string, DayScheduleDto>>({
  MONDAY: { day: 'MONDAY', enabled: false, startTime: '09:00', endTime: '18:00' },
  TUESDAY: { day: 'TUESDAY', enabled: false, startTime: '09:00', endTime: '18:00' },
  WEDNESDAY: { day: 'WEDNESDAY', enabled: false, startTime: '09:00', endTime: '18:00' },
  THURSDAY: { day: 'THURSDAY', enabled: false, startTime: '09:00', endTime: '18:00' },
  FRIDAY: { day: 'FRIDAY', enabled: false, startTime: '09:00', endTime: '18:00' },
  SATURDAY: { day: 'SATURDAY', enabled: false, startTime: '09:00', endTime: '18:00' },
  SUNDAY: { day: 'SUNDAY', enabled: false, startTime: '09:00', endTime: '18:00' }
})

const timeOptions = (() => {
  const options = []
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const formattedHour = hour.toString().padStart(2, '0')
      const formattedMinute = minute.toString().padStart(2, '0')
      const timeValue = `${formattedHour}:${formattedMinute}`
      options.push({ label: timeValue, value: timeValue })
    }
  }
  return options
})()

const isSaving = ref(false)

const daysOfWeek = computed(() => [
  { label: t('days.monday'), value: 'MONDAY' },
  { label: t('days.tuesday'), value: 'TUESDAY' },
  { label: t('days.wednesday'), value: 'WEDNESDAY' },
  { label: t('days.thursday'), value: 'THURSDAY' },
  { label: t('days.friday'), value: 'FRIDAY' },
  { label: t('days.saturday'), value: 'SATURDAY' },
  { label: t('days.sunday'), value: 'SUNDAY' }
])

const activeTab = ref('calendar')
const selectedDates = ref<string[] | null>([])
const isSavingDates = ref(false)

const columnDefs = computed<ColDef[]>(() => [
  { headerName: t('accountWorkHour.grid.date'), field: 'date', sortable: true, filter: true, editable: false },
  { headerName: t('accountWorkHour.grid.dayOfWeek'), field: 'dayOfWeek', sortable: true, filter: true, editable: false },
  { headerName: t('accountWorkHour.grid.reason'), field: 'reason', sortable: true, filter: true, editable: true }
])

const gridData = computed(() => {
  const list = Array.isArray(selectedDates.value) ? selectedDates.value : []
  return list
    .filter((d) => !Number.isNaN(new Date(d).getTime()))
    .map((dateStr) => ({
      date: format(new Date(dateStr), 'yyyy-MM-dd'),
      dayOfWeek: format(new Date(dateStr), 'EEEE', { locale: ko }),
      reason: ''
    }))
})

function onGridCellClicked(_params: any) {
  // Handled inline by AG Grid editable cells
}

async function handleUnavailableDatesUpdate() {
  if (!accountId.value) return
  try {
    isSavingDates.value = true
    const unavailableDates = gridData.value.map(row => ({
      date: row.date,
      reason: row.reason
    }))

    await apiAccountSchedule.saveUnavailableDates(accountId.value, unavailableDates)
    $q.notify({ type: 'positive', message: t('accountWorkHour.unavailable.saveSuccess') })
  } catch (error) {
    console.error('Failed to update unavailable dates:', error)
    $q.notify({ type: 'negative', message: t('accountWorkHour.unavailable.saveError') })
  } finally {
    isSavingDates.value = false
  }
}

async function loadUnavailableDates() {
  if (!accountId.value) return
  try {
    const response = await apiAccountSchedule.getUnavailableDates(accountId.value)
    if (Array.isArray(response?.data?.dates)) {
      selectedDates.value = response.data.dates.map((item: DateItem) => item.date)
    }
  } catch (error) {
    console.error('Failed to load unavailable dates:', error)
    $q.notify({ type: 'negative', message: t('accountWorkHour.unavailable.loadError') })
  }
}

const formatSchedulePreferencesForApi = () => ({
  daySchedules: Object.values(daySchedules.value)
    .filter((accountWorkHour: DayScheduleDto) => accountWorkHour.enabled)
    .map((accountWorkHour: DayScheduleDto) => ({
      day: accountWorkHour.day,
      startTime: accountWorkHour.startTime,
      endTime: accountWorkHour.endTime
    }))
})

const parseDaySchedulesFromApi = (data: any) => {
  Object.keys(daySchedules.value).forEach(day => {
    daySchedules.value[day].enabled = false
  })

  if (data?.daySchedules && Array.isArray(data.daySchedules)) {
    data.daySchedules.forEach((accountWorkHour: DayScheduleDto) => {
      const day = accountWorkHour.day
      if (daySchedules.value[day]) {
        daySchedules.value[day].enabled = true
        daySchedules.value[day].startTime = accountWorkHour.startTime
        daySchedules.value[day].endTime = accountWorkHour.endTime
      }
    })
  }
}

const handleScheduleUpdate = async () => {
  if (!accountId.value) return
  try {
    isSaving.value = true
    const formattedPreferences = formatSchedulePreferencesForApi()
    await apiAccountSchedule.saveSchedulePreferences(accountId.value, formattedPreferences)
    $q.notify({ type: 'positive', message: t('accountWorkHour.preferences.saveSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('accountWorkHour.preferences.saveError') })
  } finally {
    isSaving.value = false
  }
}

const loadSchedulePreferences = async () => {
  if (!accountId.value) return
  try {
    const response = await apiAccountSchedule.getSchedulePreferences(accountId.value)
    if (response?.data) {
      parseDaySchedulesFromApi(response.data)
    }
  } catch (error) {
    console.error('Failed to load accountWorkHour preferences:', error)
  }
}

onMounted(() => {
  void loadSchedulePreferences()
  void loadUnavailableDates()
})
</script>
