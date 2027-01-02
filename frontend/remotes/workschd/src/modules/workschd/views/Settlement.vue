<template>
  <WorkschdPage
    :title="t('settlement.pageTitle')"
    :subtitle="t('settlement.pageSubtitle')"
    test-id="settlement-page"
    hide-scope
  >
    <template #toolbar>
      <div class="settlement-week-nav" data-testid="settlement-week-nav">
        <q-btn
          flat
          round
          dense
          icon="chevron_left"
          :aria-label="t('settlement.prevWeek')"
          class="settlement-week-nav__btn"
          @click="shiftWeek(-1)"
        />
        <span class="settlement-week-nav__label">{{ weekRangeLabel }}</span>
        <q-btn
          flat
          round
          dense
          icon="chevron_right"
          :aria-label="t('settlement.nextWeek')"
          class="settlement-week-nav__btn"
          :disable="isViewingCurrentWeek"
          @click="shiftWeek(1)"
        />
      </div>
      <div v-if="canEditPay" class="settlement-pay-toolbar" data-testid="settlement-pay-toolbar">
        <q-input
          v-model.number="bulkDailyRate"
          type="number"
          outlined
          dense
          :label="t('settlement.dailyRate')"
          class="settlement-pay-toolbar__rate"
          min="0"
          max="10000000"
          step="1000"
          data-testid="settlement-bulk-daily-rate"
        />
        <q-input
          v-model.number="bulkOvertimeHourlyRate"
          type="number"
          outlined
          dense
          :label="t('settlement.overtimeHourlyRate')"
          class="settlement-pay-toolbar__rate"
          min="0"
          max="1000000"
          step="1000"
          data-testid="settlement-bulk-overtime-rate"
        />
        <div
          class="workschd-segmented settlement-rounding-toggle"
          role="group"
          :aria-label="t('settlement.overtimeRounding')"
          data-testid="settlement-bulk-rounding"
        >
          <button
            v-for="opt in roundingOptions"
            :key="opt.value"
            type="button"
            class="workschd-segmented__btn"
            :class="{ 'workschd-segmented__btn--active': bulkRoundingMode === opt.value }"
            :aria-pressed="bulkRoundingMode === opt.value"
            :data-testid="`settlement-bulk-rounding-${opt.value}`"
            @click="bulkRoundingMode = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>
        <q-btn
          unelevated
          no-caps
          color="primary"
          class="settlement-pay-toolbar__apply workschd-settlement-btn"
          :label="t('settlement.applyAll')"
          :disable="!canApplyBulkRate"
          data-testid="settlement-apply-all"
          @click="confirmApplyAllRates"
        />
      </div>
    </template>

    <div v-if="loading" class="settlement-state">
      <q-spinner color="primary" size="40px" />
      <p>{{ t('settlement.loading') }}</p>
    </div>

    <div v-else-if="errorMessage" class="settlement-state settlement-state--error">
      <p>{{ errorMessage }}</p>
      <q-btn
        unelevated
        no-caps
        color="primary"
        class="workschd-settlement-btn"
        :label="t('settlement.retry')"
        @click="loadSettlement"
      />
    </div>

    <div v-else-if="rows.length === 0" class="settlement-state">
      <p>{{ t('settlement.emptyWeek') }}</p>
    </div>

    <div v-else>
      <!-- Summary & Missing Time Filter Bar -->
      <div class="workschd-settlement-summary">
        <div class="workschd-settlement-summary__stats">
          <span>{{ t('settlement.totalShifts', { count: rows.length }) }}</span>
          <span v-if="totalMissingCount > 0" class="settlement-person__missing">
            {{ t('settlement.missingCount', { count: totalMissingCount }) }}
          </span>
        </div>
        <button
          v-if="totalMissingCount > 0"
          type="button"
          class="workschd-crud-chip workschd-crud-chip--warn"
          :class="{ 'workschd-crud-chip--active': onlyMissing }"
          :aria-pressed="onlyMissing"
          @click="onlyMissing = !onlyMissing"
        >
          <q-icon name="schedule" size="16px" aria-hidden="true" />
          <span>{{ t('settlement.filterMissingOnly', { count: totalMissingCount }) }}</span>
        </button>
      </div>

      <div v-if="teamGroups.length === 0" class="settlement-state">
        <p>{{ t('settlement.noMissingRows') }}</p>
      </div>

      <div v-else class="settlement-groups">
        <section
          v-for="group in teamGroups"
          :key="group.teamId"
          class="settlement-team"
          :data-testid="`settlement-team-${group.teamId}`"
        >
          <div class="settlement-team__header">
            <h2 class="settlement-team__name">{{ group.teamName }}</h2>
            <q-btn
              v-if="group.showCopyProof"
              flat
              no-caps
              color="primary"
              icon="content_copy"
              class="settlement-team__copy workschd-settlement-btn"
              :label="t('settlement.copyProof')"
              data-testid="settlement-copy-proof"
              @click="copyProof(group)"
            />
          </div>

          <q-card
            v-for="person in group.people"
            :key="person.accountId"
            flat
            bordered
            class="settlement-person"
          >
            <div class="settlement-person__head">
              <div class="settlement-person__head-top">
                <div class="settlement-person__title-row">
                  <span class="settlement-person__name">{{ person.total.name }}</span>
                  <q-chip
                    v-if="person.total.isLeader"
                    dense
                    color="primary"
                    text-color="white"
                    class="settlement-person__badge"
                  >
                    {{ t('settlement.teamLeader') }}
                  </q-chip>
                </div>
                <q-btn
                  v-if="canEditPay"
                  flat
                  dense
                  no-caps
                  color="primary"
                  class="settlement-person__pay-btn workschd-settlement-btn"
                  :label="t('settlement.changeRate')"
                  data-testid="settlement-change-rate"
                  @click="openPersonPayDialog(person)"
                />
              </div>

              <div class="settlement-person__summary">
                <span>{{ t('settlement.shiftCount', { count: person.total.completedShiftCount }) }} · {{ formatHoursLabel(person.total.totalMinutes) }}</span>
                <span v-if="person.total.totalBillableOvertimeMinutes > 0" class="settlement-person__overtime">
                  {{ t('settlement.overtimeShort', { billable: formatHoursLabel(person.total.totalBillableOvertimeMinutes) }) }}
                </span>
                <span v-if="person.total.missingTimeCount > 0" class="settlement-person__missing">
                  {{ t('settlement.missingCount', { count: person.total.missingTimeCount }) }}
                </span>
                <span v-if="person.total.hasMissingRate" class="settlement-person__rate-pending">
                  {{ t('settlement.ratePending') }}
                </span>
                <div
                  v-else-if="person.total.totalAmount != null"
                  class="settlement-person__pay-breakdown"
                >
                  <span class="settlement-person__pay-part">
                    {{ t('settlement.basePay') }} {{ formatCurrency(person.total.totalBaseAmount ?? 0) }}
                  </span>
                  <span class="settlement-person__pay-part">
                    {{ t('settlement.overtimePay') }} {{ formatCurrency(person.total.totalOvertimeAmount ?? 0) }}
                  </span>
                  <span class="settlement-person__amount">
                    {{ t('settlement.totalPay') }} {{ formatCurrency(person.total.totalAmount) }}
                  </span>
                </div>
              </div>
            </div>

            <ul class="settlement-jobs">
              <li
                v-for="row in person.rows"
                :key="row.taskEmployeeId"
                class="settlement-job"
              >
                <div class="settlement-job__top">
                  <div class="settlement-job__meta">
                    <span class="settlement-job__date">
                      {{ formatJobDate(row) }} · {{ t('settlement.scheduledEnd', { time: formatHm(row.endDateTime) }) }}
                    </span>
                    <span class="settlement-job__place">{{ row.shopName }} · {{ row.taskTitle }}</span>
                  </div>
                  <q-btn
                    v-if="row.canEditTime"
                    flat
                    dense
                    no-caps
                    color="secondary"
                    class="settlement-job__edit workschd-settlement-btn"
                    :label="t('settlement.editTime')"
                    data-testid="settlement-edit-time"
                    @click="openTimeDialog(row)"
                  />
                </div>

                <div class="settlement-job__detail">
                  <span v-if="isSettlementTimeMissing(row)" class="settlement-job__time">
                    <q-chip dense class="settlement-job__chip-missing">
                      {{
                        row.joinedAt && !row.leftAt
                          ? t('settlement.checkedInOnly', { start: formatHm(row.joinedAt) })
                          : t('settlement.missingTime')
                      }}
                    </q-chip>
                  </span>
                  <template v-else>
                    <span class="settlement-job__time">{{ formatJobTimeRange(row) }}</span>
                    <span class="settlement-job__hours">{{ formatHoursLabel(row.minutes ?? 0) }}</span>
                  </template>
                </div>

                <div v-if="!isSettlementTimeMissing(row)" class="settlement-job__breakdown">
                  <div class="settlement-job__metric">
                    <span class="settlement-job__metric-label">{{ t('settlement.basePay') }}</span>
                    <span v-if="row.baseAmount != null" class="settlement-job__metric-value">
                      {{ formatCurrency(row.baseAmount) }}
                    </span>
                    <span v-else class="settlement-job__rate-pending">{{ t('settlement.ratePending') }}</span>
                  </div>

                  <div class="settlement-job__metric">
                    <span class="settlement-job__metric-label">
                      {{ t('settlement.overtimeTime') }}
                      <span v-if="(row.overtimeMinutes ?? 0) > 0" class="settlement-job__rounding-tag">
                        ({{ roundingModeLabel(row.overtimeRoundingMode) }})
                      </span>
                    </span>
                    <span v-if="(row.overtimeMinutes ?? 0) > 0" class="settlement-job__metric-value">
                      {{
                        t('settlement.overtimeBreakdown', {
                          raw: formatHoursLabel(row.overtimeMinutes ?? 0),
                          billable: formatHoursLabel(row.billableOvertimeMinutes ?? 0),
                        })
                      }}
                    </span>
                    <span v-else class="settlement-job__metric-muted">{{ t('settlement.noOvertime') }}</span>
                  </div>

                  <div class="settlement-job__metric">
                    <span class="settlement-job__metric-label">{{ t('settlement.overtimePay') }}</span>
                    <span v-if="row.overtimeAmount != null" class="settlement-job__metric-value">
                      {{ formatCurrency(row.overtimeAmount) }}
                    </span>
                    <span v-else class="settlement-job__rate-pending">-</span>
                  </div>

                  <div class="settlement-job__metric settlement-job__metric--total">
                    <span class="settlement-job__metric-label">{{ t('settlement.totalPay') }}</span>
                    <span v-if="row.amount != null" class="settlement-job__amount">
                      {{ formatCurrency(row.amount) }}
                    </span>
                    <span v-else class="settlement-job__rate-pending">{{ t('settlement.ratePending') }}</span>
                  </div>
                </div>
              </li>
            </ul>
          </q-card>
        </section>
      </div>
    </div>

    <!-- Edit Check-in / Check-out Time Dialog -->
    <q-dialog v-model="timeDialogOpen" :maximized="Boolean($q.screen?.lt?.sm)" persistent>
      <q-card class="dialog-card small">
        <q-card-section class="dialog-title">
          <h3 class="settlement-dialog__title">{{ t('settlement.editTimeTitle') }}</h3>
          <q-btn icon="close" flat round dense :aria-label="t('common.close')" @click="timeDialogOpen = false" />
        </q-card-section>
        <q-card-section class="dialog-content settlement-dialog__body">
          <p v-if="editingRow" class="settlement-dialog__hint">
            {{ t('settlement.scheduledEnd', { time: formatFullDateTime(editingRow.endDateTime) }) }}
            · {{ roundingModeLabel(editingRow.overtimeRoundingMode) }}
          </p>
          <q-input
            v-model="timeForm.joinedAt"
            type="datetime-local"
            outlined
            stack-label
            :label="t('settlement.checkIn')"
            class="settlement-dialog__field"
          />
          <q-input
            v-model="timeForm.leftAt"
            type="datetime-local"
            outlined
            stack-label
            :label="t('settlement.checkOut')"
            class="settlement-dialog__field"
            clearable
          />
          <div v-if="timeEditPreview" class="settlement-dialog__preview" data-testid="settlement-time-preview">
            <div class="settlement-dialog__preview-title">{{ t('settlement.editTimePreview') }}</div>
            <div class="settlement-dialog__preview-row">
              <span>{{ t('settlement.overtimeTime') }}</span>
              <span>
                {{
                  timeEditPreview.overtimeMinutes > 0
                    ? t('settlement.overtimeBreakdown', {
                        raw: formatHoursLabel(timeEditPreview.overtimeMinutes),
                        billable: formatHoursLabel(timeEditPreview.billableOvertimeMinutes),
                      })
                    : t('settlement.noOvertime')
                }}
              </span>
            </div>
            <div v-if="timeEditPreview.amount != null" class="settlement-dialog__preview-row settlement-dialog__preview-row--total">
              <span>
                {{ t('settlement.basePay') }} {{ formatCurrency(timeEditPreview.baseAmount ?? 0) }}
                + {{ t('settlement.overtimePay') }} {{ formatCurrency(timeEditPreview.overtimeAmount ?? 0) }}
              </span>
              <strong>{{ formatCurrency(timeEditPreview.amount) }}</strong>
            </div>
          </div>
          <p v-if="timeFormError" class="settlement-dialog__error">{{ timeFormError }}</p>
        </q-card-section>
        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('settlement.cancel')" @click="timeDialogOpen = false" />
          <q-btn
            unelevated
            no-caps
            color="primary"
            class="workschd-settlement-btn"
            :label="t('settlement.save')"
            :loading="timeSaving"
            data-testid="settlement-save-time"
            @click="saveTime"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Per-Worker Daily & Overtime Pay Dialog -->
    <q-dialog v-model="payDialogOpen" :maximized="Boolean($q.screen?.lt?.sm)" persistent>
      <q-card class="dialog-card small" data-testid="settlement-pay-dialog">
        <q-card-section class="dialog-title">
          <h3 class="settlement-dialog__title">
            {{ editingPayPerson ? t('settlement.changeRateFor', { name: editingPayPerson.total.name }) : '' }}
          </h3>
          <q-btn icon="close" flat round dense :aria-label="t('common.close')" @click="payDialogOpen = false" />
        </q-card-section>
        <q-card-section class="dialog-content settlement-dialog__body">
          <q-input
            v-model.number="payForm.dailyRate"
            type="number"
            outlined
            stack-label
            :label="t('settlement.dailyRate')"
            min="0"
            max="10000000"
            step="1000"
            class="settlement-dialog__field"
            data-testid="settlement-person-daily-rate"
          />
          <q-input
            v-model.number="payForm.overtimeHourlyRate"
            type="number"
            outlined
            stack-label
            :label="t('settlement.overtimeHourlyRate')"
            min="0"
            max="1000000"
            step="1000"
            class="settlement-dialog__field"
            data-testid="settlement-person-overtime-rate"
          />
          <div class="settlement-dialog__field">
            <div class="settlement-dialog__label">{{ t('settlement.overtimeRounding') }}</div>
            <div
              class="workschd-segmented settlement-rounding-toggle settlement-rounding-toggle--full"
              role="group"
              :aria-label="t('settlement.overtimeRounding')"
            >
              <button
                v-for="opt in roundingOptions"
                :key="opt.value"
                type="button"
                class="workschd-segmented__btn"
                :class="{ 'workschd-segmented__btn--active': payForm.overtimeRoundingMode === opt.value }"
                :aria-pressed="payForm.overtimeRoundingMode === opt.value"
                :data-testid="`settlement-person-rounding-${opt.value}`"
                @click="payForm.overtimeRoundingMode = opt.value"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>
          <p v-if="payFormError" class="settlement-dialog__error">{{ payFormError }}</p>
        </q-card-section>
        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('settlement.cancel')" @click="payDialogOpen = false" />
          <q-btn
            unelevated
            no-caps
            color="primary"
            class="workschd-settlement-btn"
            :label="t('settlement.save')"
            :loading="paySaving"
            data-testid="settlement-save-person-pay"
            @click="savePersonPay"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </WorkschdPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { date, useQuasar, copyToClipboard } from 'quasar'
import { useI18n } from 'vue-i18n'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import settlementApi, {
  type OvertimeRoundingMode,
  type SettlementRow,
} from '@/modules/workschd/api/api-settlement'
import { toApiDateTime } from '@/modules/workschd/api/api-task'
import {
  addWeeks,
  formatDateKey,
  isCurrentWeekMonday,
  mondayOfWeek,
  sundayOfWeek,
} from '@/modules/workschd/utils/task-calendar'
import { endAfterStartRule } from '@/modules/workschd/utils/task-datetime'
import {
  buildProofText,
  formatHoursLabel,
  isSettlementTimeMissing,
  previewDailyOvertimePay,
  sumPersonTotals,
} from '@/modules/workschd/utils/settlement-text'

const { t } = useI18n()
const $q = useQuasar()

const loading = ref(false)
const errorMessage = ref('')
const canEditPay = ref(false)
const rows = ref<SettlementRow[]>([])
const onlyMissing = ref(false)
const weekMonday = ref(mondayOfWeek())
const bulkDailyRate = ref<number | null>(null)
const bulkOvertimeHourlyRate = ref<number | null>(0)
const bulkRoundingMode = ref<OvertimeRoundingMode>('FLOOR_30')
const fetchGeneration = ref(0)

const roundingOptions = computed<Array<{ value: OvertimeRoundingMode; label: string }>>(() => [
  { value: 'FLOOR_30', label: t('settlement.roundingFloor30') },
  { value: 'CEIL_30', label: t('settlement.roundingCeil30') },
])

function roundingModeLabel(mode: OvertimeRoundingMode): string {
  return mode === 'CEIL_30' ? t('settlement.roundingCeil30') : t('settlement.roundingFloor30')
}

const totalMissingCount = computed(() => rows.value.filter(isSettlementTimeMissing).length)
const visibleRows = computed(() =>
  onlyMissing.value ? rows.value.filter(isSettlementTimeMissing) : rows.value
)

const timeDialogOpen = ref(false)
const timeSaving = ref(false)
const timeFormError = ref('')
const editingRow = ref<SettlementRow | null>(null)
const timeForm = ref({ joinedAt: '', leftAt: '' as string | null })

const payDialogOpen = ref(false)
const paySaving = ref(false)
const payFormError = ref('')
const editingPayPerson = ref<PersonGroup | null>(null)
const payForm = ref<{
  dailyRate: number | null
  overtimeHourlyRate: number | null
  overtimeRoundingMode: OvertimeRoundingMode
}>({
  dailyRate: null,
  overtimeHourlyRate: 0,
  overtimeRoundingMode: 'FLOOR_30',
})

const isViewingCurrentWeek = computed(() => isCurrentWeekMonday(weekMonday.value))

const weekdayShort = computed(() => [
  t('settlement.weekday.sun'),
  t('settlement.weekday.mon'),
  t('settlement.weekday.tue'),
  t('settlement.weekday.wed'),
  t('settlement.weekday.thu'),
  t('settlement.weekday.fri'),
  t('settlement.weekday.sat'),
])

function formatWeekdayShort(d: Date): string {
  return weekdayShort.value[d.getDay()] ?? ''
}

const weekRangeLabel = computed(() => {
  const start = weekMonday.value
  const end = sundayOfWeek(start)
  const fmt = (d: Date) =>
    `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')} (${formatWeekdayShort(d)})`
  return `${fmt(start)} ~ ${fmt(end)}`
})

interface PersonGroup {
  accountId: number
  rows: SettlementRow[]
  total: ReturnType<typeof sumPersonTotals>
}

interface TeamGroup {
  teamId: number
  teamName: string
  people: PersonGroup[]
  showCopyProof: boolean
}

const teamGroups = computed((): TeamGroup[] => {
  const byTeam = new Map<number, SettlementRow[]>()
  for (const row of visibleRows.value) {
    const list = byTeam.get(row.teamId) ?? []
    list.push(row)
    byTeam.set(row.teamId, list)
  }

  return [...byTeam.entries()].map(([teamId, teamRows]) => {
    const byPerson = new Map<number, SettlementRow[]>()
    for (const row of teamRows) {
      const list = byPerson.get(row.accountId) ?? []
      list.push(row)
      byPerson.set(row.accountId, list)
    }
    const people: PersonGroup[] = [...byPerson.values()].map((personRows) => {
      const sorted = [...personRows].sort(
        (a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime(),
      )
      return {
        accountId: personRows[0].accountId,
        rows: sorted,
        total: sumPersonTotals(personRows),
      }
    })
    people.sort((a, b) => {
      if (a.total.isLeader !== b.total.isLeader) return a.total.isLeader ? -1 : 1
      return a.accountId - b.accountId
    })
    const showCopyProof = teamRows.some((r) => r.canEditTime)
    return {
      teamId,
      teamName: teamRows[0]?.teamName ?? '',
      people,
      showCopyProof,
    }
  })
})

function isValidDailyRate(rate: unknown): rate is number {
  return typeof rate === 'number' && Number.isInteger(rate) && rate >= 0 && rate <= 10_000_000
}

function isValidOvertimeRate(rate: unknown): rate is number {
  return typeof rate === 'number' && Number.isInteger(rate) && rate >= 0 && rate <= 1_000_000
}

function normalizedOvertimeRate(value: unknown): number {
  if (value === '' || value === null || value === undefined) return 0
  return Number(value)
}

const canApplyBulkRate = computed(() => {
  const daily = bulkDailyRate.value
  const overtime = normalizedOvertimeRate(bulkOvertimeHourlyRate.value)
  return isValidDailyRate(daily) && isValidOvertimeRate(overtime) && rows.value.length > 0
})

const timeEditPreview = computed(() => {
  if (!editingRow.value || !timeForm.value.joinedAt || !timeForm.value.leftAt) return null
  return previewDailyOvertimePay({
    joinedAt: timeForm.value.joinedAt,
    leftAt: timeForm.value.leftAt,
    endDateTime: editingRow.value.endDateTime,
    dailyRate: editingRow.value.dailyRate,
    overtimeHourlyRate: editingRow.value.overtimeHourlyRate,
    overtimeRoundingMode: editingRow.value.overtimeRoundingMode,
  })
})

function formatCurrency(amount: number): string {
  return t('settlement.amountWon', { amount: amount.toLocaleString() })
}

function formatHm(iso: string): string {
  return date.formatDate(iso, 'HH:mm')
}

function formatFullDateTime(iso: string): string {
  return date.formatDate(iso, 'YYYY-MM-DD HH:mm')
}

function toLocalInputValue(iso: string): string {
  return date.formatDate(iso, 'YYYY-MM-DDTHH:mm')
}

function formatJobDate(row: SettlementRow): string {
  const d = new Date(row.startDateTime)
  return t('settlement.jobDate', {
    month: d.getMonth() + 1,
    day: d.getDate(),
    weekday: formatWeekdayShort(d),
  })
}

function formatJobTimeRange(row: SettlementRow): string {
  if (!row.joinedAt || !row.leftAt) return ''
  const start = date.formatDate(row.joinedAt, 'HH:mm')
  const end = date.formatDate(row.leftAt, 'HH:mm')
  const startDay = date.formatDate(row.joinedAt, 'MM.DD')
  const endDay = date.formatDate(row.leftAt, 'MM.DD')
  if (startDay !== endDay) {
    return t('settlement.timeRangeCrossDay', { start, end, endDate: endDay })
  }
  return t('settlement.timeRange', { start, end })
}

async function loadSettlement() {
  const generation = ++fetchGeneration.value
  loading.value = true
  errorMessage.value = ''
  try {
    const week = formatDateKey(weekMonday.value)
    const res = await settlementApi.fetchSettlement(week)
    if (generation !== fetchGeneration.value) return
    canEditPay.value = res.data.canEditPay
    rows.value = res.data.rows ?? []
  } catch (err: unknown) {
    if (generation !== fetchGeneration.value) return
    const message =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message
    errorMessage.value = message || t('settlement.loadFailed')
    rows.value = []
  } finally {
    if (generation === fetchGeneration.value) {
      loading.value = false
    }
  }
}

function shiftWeek(delta: number) {
  onlyMissing.value = false
  weekMonday.value = addWeeks(weekMonday.value, delta)
}

watch(weekMonday, () => {
  void loadSettlement()
}, { immediate: true })

function openTimeDialog(row: SettlementRow) {
  editingRow.value = row
  const scheduledEnd = new Date(row.endDateTime) <= new Date() ? row.endDateTime : null
  const leftAt = row.leftAt ?? scheduledEnd
  timeFormError.value = ''
  timeForm.value = {
    joinedAt: row.joinedAt
      ? toLocalInputValue(row.joinedAt)
      : toLocalInputValue(row.startDateTime),
    leftAt: leftAt ? toLocalInputValue(leftAt) : '',
  }
  timeDialogOpen.value = true
}

async function saveTime() {
  if (!editingRow.value) return
  const joinedAt = timeForm.value.joinedAt
  const leftAt = timeForm.value.leftAt || null
  if (!joinedAt) {
    timeFormError.value = t('settlement.checkInRequired')
    return
  }
  const endRule = endAfterStartRule(joinedAt, leftAt ?? undefined)
  if (endRule !== true) {
    timeFormError.value = t('settlement.endBeforeStart')
    return
  }
  timeSaving.value = true
  try {
    await settlementApi.updateSettlementTime(editingRow.value.taskEmployeeId, {
      joinedAt: toApiDateTime(joinedAt)!,
      leftAt: leftAt ? toApiDateTime(leftAt)! : null,
    })
    timeDialogOpen.value = false
    $q.notify({ type: 'positive', message: t('settlement.saveSuccess') })
    await loadSettlement()
  } catch (err: unknown) {
    const message =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message
    $q.notify({
      type: 'negative',
      message: message || t('settlement.saveFailed'),
    })
  } finally {
    timeSaving.value = false
  }
}

function confirmApplyAllRates() {
  const dailyRate = bulkDailyRate.value
  const overtimeHourlyRate = normalizedOvertimeRate(bulkOvertimeHourlyRate.value)
  if (!isValidDailyRate(dailyRate) || !isValidOvertimeRate(overtimeHourlyRate)) return
  const ids = rows.value.map((r) => r.taskEmployeeId)
  $q.dialog({
    title: t('settlement.applyAllTitle'),
    message: t('settlement.applyAllConfirm', {
      dailyRate: dailyRate.toLocaleString(),
      overtimeRate: overtimeHourlyRate.toLocaleString(),
      rounding: roundingModeLabel(bulkRoundingMode.value),
      count: ids.length,
    }),
    cancel: true,
    persistent: true,
  }).onOk(() => {
    void applyPayRates({
      taskEmployeeIds: ids,
      dailyRate,
      overtimeHourlyRate,
      overtimeRoundingMode: bulkRoundingMode.value,
    })
  })
}

function openPersonPayDialog(person: PersonGroup) {
  editingPayPerson.value = person
  const sample = person.rows.find((r) => r.dailyRate != null) ?? person.rows[0]
  payFormError.value = ''
  payForm.value = {
    dailyRate: sample?.dailyRate ?? null,
    overtimeHourlyRate: sample?.overtimeHourlyRate ?? 0,
    overtimeRoundingMode: sample?.overtimeRoundingMode ?? 'FLOOR_30',
  }
  payDialogOpen.value = true
}

async function savePersonPay() {
  if (!editingPayPerson.value) return
  const dailyRate = payForm.value.dailyRate
  const overtimeHourlyRate = normalizedOvertimeRate(payForm.value.overtimeHourlyRate)
  if (!isValidDailyRate(dailyRate) || !isValidOvertimeRate(overtimeHourlyRate)) {
    payFormError.value = t('settlement.invalidPayInput')
    return
  }
  paySaving.value = true
  payFormError.value = ''
  try {
    const ok = await applyPayRates({
      taskEmployeeIds: editingPayPerson.value.rows.map((r) => r.taskEmployeeId),
      dailyRate,
      overtimeHourlyRate,
      overtimeRoundingMode: payForm.value.overtimeRoundingMode,
    })
    if (ok) {
      payDialogOpen.value = false
    }
  } finally {
    paySaving.value = false
  }
}

async function applyPayRates(payload: {
  taskEmployeeIds: number[]
  dailyRate: number
  overtimeHourlyRate: number
  overtimeRoundingMode: OvertimeRoundingMode
}): Promise<boolean> {
  try {
    await settlementApi.updateSettlementPay(payload)
    $q.notify({ type: 'positive', message: t('settlement.paySaveSuccess') })
    await loadSettlement()
    return true
  } catch (err: unknown) {
    const message =
      (err as { response?: { data?: { message?: string } } })?.response?.data?.message
    $q.notify({
      type: 'negative',
      message: message || t('settlement.paySaveFailed'),
    })
    return false
  }
}

async function copyProof(group: TeamGroup) {
  const teamRows = rows.value.filter((r) => r.teamId === group.teamId)
  const weekStart = formatDateKey(weekMonday.value)
  const weekEnd = formatDateKey(sundayOfWeek(weekMonday.value))
  const text = buildProofText(weekStart, weekEnd, group.teamName, teamRows)
  try {
    await copyToClipboard(text)
    $q.notify({ type: 'positive', message: t('settlement.copySuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('settlement.copyFailed') })
  }
}
</script>
