<template>
  <q-page class="invest-page" data-testid="invest-indicators">
    <div class="invest-page__container">
      <!-- Header -->
      <header class="invest-page__header">
        <div>
          <h1 class="invest-page__title">{{ t('invest.indicators.title') }}</h1>
          <p class="invest-page__subtitle">{{ t('invest.indicators.subtitle') }}</p>
        </div>
        <div class="invest-page__actions">
          <q-btn
            outline
            no-caps
            icon="stacked_line_chart"
            :label="t('invest.indicators.openDashboard')"
            @click="router.push('/invest/dashboard')"
          />
          <q-btn
            outline
            no-caps
            icon="hub"
            :label="t('invest.indicators.openIntegrations')"
            @click="router.push('/admin/integrations')"
          />
          <q-btn
            outline
            no-caps
            icon="storage"
            :label="t('invest.indicators.openAdminRecords')"
            @click="router.push('/admin/records')"
          />
          <q-btn
            color="primary"
            unelevated
            no-caps
            icon="add"
            data-testid="invest-add-indicator"
            :label="t('invest.indicators.addIndicator')"
            @click="openCreateDialog"
          />
        </div>
      </header>

      <!-- Sync & Backfill Toolbar -->
      <section class="invest-toolbar-card">
        <div class="invest-backfill-inputs">
          <q-input
            v-model="search"
            outlined
            dense
            clearable
            :placeholder="t('invest.indicators.searchPlaceholder')"
          >
            <template #prepend>
              <q-icon name="search" size="18px" />
            </template>
          </q-input>
          <q-input
            v-model="backfillFrom"
            outlined
            dense
            type="date"
            stack-label
            :label="t('invest.indicators.backfillFrom')"
            class="invest-date-input"
          />
          <q-input
            v-model="backfillTo"
            outlined
            dense
            type="date"
            stack-label
            :label="t('invest.indicators.backfillTo')"
            class="invest-date-input"
          />
        </div>

        <div class="invest-page__actions">
          <q-btn
            color="secondary"
            unelevated
            no-caps
            icon="sync"
            data-testid="invest-sync-all"
            :label="t('invest.indicators.syncAll')"
            :loading="isSyncingAll"
            @click="handleSyncAll"
          />
          <q-btn
            flat
            dense
            no-caps
            icon="refresh"
            :label="t('common.refresh')"
            @click="refreshAll"
          />
        </div>
      </section>

      <!-- Main Tabs (Indicators / Sync Logs) -->
      <section class="invest-panel">
        <q-tabs v-model="activeTab" dense align="left" active-color="primary" class="q-mb-md">
          <q-tab name="indicators" icon="list_alt" :label="t('invest.indicators.tabs.indicators')" />
          <q-tab name="logs" icon="history" :label="t('invest.indicators.tabs.logs')" />
        </q-tabs>

        <!-- Indicators Table -->
        <q-table
          v-if="activeTab === 'indicators'"
          flat
          dense
          :rows="filteredIndicators"
          :columns="indicatorColumns"
          row-key="id"
          :loading="store.isLoadingIndicators"
          :pagination="{ rowsPerPage: 20 }"
        >
          <template #body-cell-code="props">
            <q-td :props="props" class="invest-mono text-weight-bold">
              <span class="invest-color-swatch" :style="{ backgroundColor: props.row.color }" />
              {{ props.row.code }}
            </q-td>
          </template>

          <template #body-cell-category="props">
            <q-td :props="props">
              <q-badge outline color="primary" :label="categoryLabel(props.row.category)" />
            </q-td>
          </template>

          <template #body-cell-source="props">
            <q-td :props="props">
              <div class="text-weight-medium">{{ props.row.sourceType }}</div>
              <div class="invest-mono text-caption text-grey-7">{{ props.row.sourceSymbol || '-' }}</div>
            </q-td>
          </template>

          <template #body-cell-frequency="props">
            <q-td :props="props">{{ frequencyLabel(props.row.frequency) }}</q-td>
          </template>

          <template #body-cell-count="props">
            <q-td :props="props" class="invest-mono">
              <div>{{ props.row.observationCount }}</div>
              <div v-if="props.row.latestDate" class="text-caption text-grey-6">
                ~ {{ props.row.latestDate }}
              </div>
            </q-td>
          </template>

          <template #body-cell-lastSync="props">
            <q-td :props="props" class="text-caption">
              {{ formatDateTime(props.row.lastSyncedAt) }}
            </q-td>
          </template>

          <template #body-cell-status="props">
            <q-td :props="props">
              <q-badge
                v-if="props.row.lastSyncStatus"
                :color="statusColor(props.row.lastSyncStatus)"
                :label="props.row.lastSyncStatus"
              >
                <q-tooltip v-if="props.row.lastSyncError">
                  {{ props.row.lastSyncError }}
                </q-tooltip>
              </q-badge>
              <span v-else class="text-grey-5">-</span>
            </q-td>
          </template>

          <template #body-cell-isActive="props">
            <q-td :props="props">
              <q-toggle
                dense
                :model-value="props.row.isActive"
                @update:model-value="(val) => toggleActive(props.row, val)"
              />
            </q-td>
          </template>

          <template #body-cell-actions="props">
            <q-td :props="props" class="q-gutter-xs">
              <q-btn
                flat
                round
                dense
                icon="sync"
                color="secondary"
                :loading="syncingIndicatorId === props.row.id"
                @click="handleSyncOne(props.row)"
              >
                <q-tooltip>{{ t('invest.indicators.syncAll') }} ({{ props.row.code }})</q-tooltip>
              </q-btn>
              <q-btn
                flat
                round
                dense
                icon="table_chart"
                color="primary"
                @click="openValuesDialog(props.row)"
              >
                <q-tooltip>{{ t('invest.indicators.valuesDialog.title') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense icon="edit" @click="openEditDialog(props.row)">
                <q-tooltip>{{ t('common.edit') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense icon="delete" color="negative" @click="confirmDelete(props.row)">
                <q-tooltip>{{ t('common.delete') }}</q-tooltip>
              </q-btn>
            </q-td>
          </template>
        </q-table>

        <!-- Sync Logs Table -->
        <q-table
          v-else
          flat
          dense
          :rows="store.syncLogs"
          :columns="logColumns"
          row-key="id"
          :pagination="{ rowsPerPage: 25 }"
        >
          <template #body-cell-startedAt="props">
            <q-td :props="props" class="invest-mono text-caption">
              {{ formatDateTime(props.row.startedAt) }}
            </q-td>
          </template>
          <template #body-cell-indicator="props">
            <q-td :props="props">
              <strong>{{ props.row.indicatorCode || '-' }}</strong>
              <span v-if="props.row.indicatorName" class="text-caption text-grey-7 q-ml-xs">
                {{ props.row.indicatorName }}
              </span>
            </q-td>
          </template>
          <template #body-cell-range="props">
            <q-td :props="props" class="invest-mono text-caption">
              {{ props.row.startDate || '-' }} ~ {{ props.row.endDate || '-' }}
            </q-td>
          </template>
          <template #body-cell-counts="props">
            <q-td :props="props" class="invest-mono">
              {{ props.row.fetchedCount }} / {{ props.row.upsertedCount }}
            </q-td>
          </template>
          <template #body-cell-status="props">
            <q-td :props="props">
              <q-badge :color="statusColor(props.row.status)" :label="props.row.status" />
            </q-td>
          </template>
          <template #body-cell-message="props">
            <q-td :props="props" class="text-caption">
              <div>{{ props.row.message || '-' }}</div>
              <div v-if="props.row.errorDetail" class="text-negative">
                {{ props.row.errorDetail }}
              </div>
            </q-td>
          </template>
        </q-table>
      </section>
    </div>

    <!-- Create / Edit Indicator Dialog -->
    <q-dialog v-model="isFormOpen" persistent>
      <q-card class="invest-dialog-card">
        <q-card-section class="row items-center justify-between">
          <div class="text-h6">
            {{ editingId ? t('invest.indicators.dialog.editTitle') : t('invest.indicators.dialog.createTitle') }}
          </div>
          <q-btn flat round dense icon="close" v-close-popup />
        </q-card-section>

        <q-separator />

        <q-card-section>
          <div class="invest-form-grid">
            <q-input
              v-model="form.code"
              outlined
              dense
              :disable="Boolean(editingId)"
              :label="t('invest.indicators.dialog.code')"
            />
            <q-input v-model="form.name" outlined dense :label="t('invest.indicators.dialog.name')" />
            <q-input v-model="form.nameEn" outlined dense :label="t('invest.indicators.dialog.nameEn')" />
            <q-select
              v-model="form.category"
              outlined
              dense
              emit-value
              map-options
              :options="categorySelectOptions"
              :label="t('invest.indicators.dialog.category')"
            />
            <q-select
              v-model="form.sourceType"
              outlined
              dense
              emit-value
              map-options
              :options="sourceSelectOptions"
              :label="t('invest.indicators.dialog.sourceType')"
            />
            <q-select
              v-model="form.frequency"
              outlined
              dense
              emit-value
              map-options
              :options="frequencySelectOptions"
              :label="t('invest.indicators.dialog.frequency')"
            />
            <q-input
              v-model="form.sourceSymbol"
              outlined
              dense
              class="invest-form-grid__full"
              :label="t('invest.indicators.dialog.sourceSymbol')"
              :hint="t('invest.indicators.dialog.symbolHint')"
            />
            <q-input v-model="form.unit" outlined dense :label="t('invest.indicators.dialog.unit')" />
            <q-input v-model="form.color" outlined dense :label="t('invest.indicators.dialog.color')">
              <template #append>
                <span class="invest-color-swatch" :style="{ backgroundColor: form.color }" />
              </template>
            </q-input>
            <q-input
              v-model.number="form.sortOrder"
              outlined
              dense
              type="number"
              :label="t('invest.indicators.dialog.sortOrder')"
            />
            <div class="row items-center">
              <q-toggle v-model="form.isActive" :label="t('invest.indicators.dialog.isActive')" />
            </div>
            <q-input
              v-model="form.description"
              outlined
              dense
              type="textarea"
              rows="2"
              class="invest-form-grid__full"
              :label="t('invest.indicators.dialog.description')"
            />
          </div>
        </q-card-section>

        <q-separator />

        <q-card-actions align="right">
          <q-btn flat no-caps :label="t('common.cancel')" v-close-popup />
          <q-btn
            color="primary"
            unelevated
            no-caps
            :label="t('common.save')"
            :loading="isSavingIndicator"
            @click="saveIndicator"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <!-- Observations & Manual Override Dialog -->
    <q-dialog v-model="isValuesOpen">
      <q-card class="invest-values-dialog-card">
        <q-card-section class="row items-center justify-between">
          <div>
            <div class="text-h6">
              {{ t('invest.indicators.valuesDialog.title') }}
            </div>
            <div v-if="activeIndicator" class="text-caption text-grey-7">
              {{ activeIndicator.name }} ({{ activeIndicator.code }}) · {{ activeIndicator.unit }}
            </div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup />
        </q-card-section>

        <q-separator />

        <q-card-section>
          <!-- Manual Add / Correction Form -->
          <div class="invest-manual-form">
            <q-input
              v-model="manualForm.obsDate"
              outlined
              dense
              type="date"
              stack-label
              :label="t('invest.indicators.valuesDialog.obsDate')"
            />
            <q-input
              v-model.number="manualForm.value"
              outlined
              dense
              type="number"
              step="any"
              :label="t('invest.indicators.valuesDialog.value')"
            />
            <q-input
              v-model="manualForm.note"
              outlined
              dense
              :label="t('invest.indicators.valuesDialog.note')"
            />
            <q-btn
              color="primary"
              unelevated
              no-caps
              icon="save"
              :label="t('invest.indicators.valuesDialog.saveValue')"
              :loading="isSavingValue"
              @click="saveManualValue"
            />
          </div>

          <!-- Values Table -->
          <q-table
            flat
            dense
            :rows="indicatorValues"
            :columns="valueColumns"
            row-key="id"
            :loading="isLoadingValues"
            :pagination="{ rowsPerPage: 15 }"
            :no-data-label="t('invest.indicators.valuesDialog.empty')"
          >
            <template #body-cell-obsDate="props">
              <q-td :props="props" class="invest-mono">{{ props.row.obsDate }}</q-td>
            </template>
            <template #body-cell-value="props">
              <q-td :props="props" class="invest-mono text-weight-medium">
                {{ formatValue(props.row.value) }}
              </q-td>
            </template>
            <template #body-cell-isManual="props">
              <q-td :props="props">
                <q-badge
                  :color="props.row.isManual ? 'amber-8' : 'blue-grey-6'"
                  :label="
                    props.row.isManual
                      ? t('invest.indicators.valuesDialog.manualBadge')
                      : t('invest.indicators.valuesDialog.autoBadge')
                  "
                />
              </q-td>
            </template>
            <template #body-cell-actions="props">
              <q-td :props="props" class="q-gutter-xs">
                <q-btn flat round dense icon="edit" size="sm" @click="prefillManualForm(props.row)" />
                <q-btn
                  flat
                  round
                  dense
                  icon="delete"
                  size="sm"
                  color="negative"
                  @click="confirmDeleteValue(props.row)"
                />
              </q-td>
            </template>
          </q-table>
        </q-card-section>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import {
  investApi,
  type IndicatorValueRecord,
  type InvestIndicatorForm,
  type InvestIndicatorRecord,
} from '../api/api-invest'
import { useInvestStore } from '../store/store-invest'

const router = useRouter()
const { t, te } = useI18n()
const $q = useQuasar()
const store = useInvestStore()

const activeTab = ref<'indicators' | 'logs'>('indicators')
const search = ref('')
const backfillFrom = ref('')
const backfillTo = ref('')
const isSyncingAll = ref(false)
const syncingIndicatorId = ref<number | null>(null)

// Indicator form state
const isFormOpen = ref(false)
const isSavingIndicator = ref(false)
const editingId = ref<number | null>(null)
const form = reactive<InvestIndicatorForm>({
  code: '',
  name: '',
  nameEn: '',
  category: 'COMMODITY',
  sourceType: 'YAHOO',
  sourceSymbol: '',
  frequency: 'DAILY',
  unit: '',
  color: '#2563EB',
  description: '',
  sortOrder: 100,
  isActive: true,
})

// Values dialog state
const isValuesOpen = ref(false)
const isLoadingValues = ref(false)
const isSavingValue = ref(false)
const activeIndicator = ref<InvestIndicatorRecord | null>(null)
const indicatorValues = ref<IndicatorValueRecord[]>([])
const manualForm = reactive({
  obsDate: new Date().toISOString().slice(0, 10),
  value: 0,
  note: '',
})

const filteredIndicators = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return store.indicators
  return store.indicators.filter(
    (item) =>
      item.code.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      (item.nameEn ?? '').toLowerCase().includes(q) ||
      item.sourceSymbol.toLowerCase().includes(q),
  )
})

const categorySelectOptions = computed(() => [
  { label: t('invest.categories.COMMODITY'), value: 'COMMODITY' },
  { label: t('invest.categories.MONEY_SUPPLY'), value: 'MONEY_SUPPLY' },
  { label: t('invest.categories.EQUITY_INDEX'), value: 'EQUITY_INDEX' },
  { label: t('invest.categories.CUSTOM'), value: 'CUSTOM' },
])

const sourceSelectOptions = computed(() => [
  { label: t('invest.sources.YAHOO'), value: 'YAHOO' },
  { label: t('invest.sources.FRED_CSV'), value: 'FRED_CSV' },
  { label: t('invest.sources.FRED_API'), value: 'FRED_API' },
  { label: t('invest.sources.ECOS'), value: 'ECOS' },
  { label: t('invest.sources.MANUAL'), value: 'MANUAL' },
])

const frequencySelectOptions = computed(() => [
  { label: t('invest.frequencies.DAILY'), value: 'DAILY' },
  { label: t('invest.frequencies.WEEKLY'), value: 'WEEKLY' },
  { label: t('invest.frequencies.MONTHLY'), value: 'MONTHLY' },
])

const indicatorColumns = computed(() => [
  { name: 'code', label: t('invest.indicators.columns.code'), field: 'code', align: 'left' as const, sortable: true },
  { name: 'name', label: t('invest.indicators.columns.name'), field: 'name', align: 'left' as const, sortable: true },
  { name: 'category', label: t('invest.indicators.columns.category'), field: 'category', align: 'left' as const },
  { name: 'source', label: t('invest.indicators.columns.source'), field: 'sourceType', align: 'left' as const },
  { name: 'frequency', label: t('invest.indicators.columns.frequency'), field: 'frequency', align: 'center' as const },
  { name: 'unit', label: t('invest.indicators.columns.unit'), field: 'unit', align: 'center' as const },
  { name: 'count', label: t('invest.indicators.columns.count'), field: 'observationCount', align: 'right' as const, sortable: true },
  { name: 'lastSync', label: t('invest.indicators.columns.lastSync'), field: 'lastSyncedAt', align: 'left' as const },
  { name: 'status', label: t('invest.indicators.columns.status'), field: 'lastSyncStatus', align: 'center' as const },
  { name: 'isActive', label: t('invest.indicators.columns.active'), field: 'isActive', align: 'center' as const },
  { name: 'actions', label: t('invest.indicators.columns.actions'), field: 'id', align: 'right' as const },
])

const logColumns = computed(() => [
  { name: 'startedAt', label: t('invest.indicators.logColumns.startedAt'), field: 'startedAt', align: 'left' as const },
  { name: 'indicator', label: t('invest.indicators.logColumns.indicator'), field: 'indicatorCode', align: 'left' as const },
  { name: 'triggerType', label: t('invest.indicators.logColumns.trigger'), field: 'triggerType', align: 'center' as const },
  { name: 'range', label: t('invest.indicators.logColumns.range'), field: 'startDate', align: 'center' as const },
  { name: 'counts', label: t('invest.indicators.logColumns.counts'), field: 'upsertedCount', align: 'right' as const },
  { name: 'status', label: t('invest.indicators.logColumns.status'), field: 'status', align: 'center' as const },
  { name: 'message', label: t('invest.indicators.logColumns.message'), field: 'message', align: 'left' as const },
])

const valueColumns = computed(() => [
  { name: 'obsDate', label: t('invest.indicators.valuesDialog.obsDate'), field: 'obsDate', align: 'left' as const, sortable: true },
  { name: 'value', label: t('invest.indicators.valuesDialog.value'), field: 'value', align: 'right' as const, sortable: true },
  { name: 'isManual', label: t('invest.indicators.columns.status'), field: 'isManual', align: 'center' as const },
  { name: 'note', label: t('invest.indicators.valuesDialog.note'), field: 'note', align: 'left' as const },
  { name: 'actions', label: t('invest.indicators.columns.actions'), field: 'id', align: 'right' as const },
])

function categoryLabel(cat: string): string {
  const key = `invest.categories.${cat}`
  return te(key) ? t(key) : cat
}

function frequencyLabel(freq: string): string {
  const key = `invest.frequencies.${freq}`
  return te(key) ? t(key) : freq
}

function statusColor(status: string): string {
  switch (status) {
    case 'SUCCESS':
      return 'positive'
    case 'FAILED':
      return 'negative'
    case 'RUNNING':
      return 'info'
    default:
      return 'grey-7'
  }
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, {
    year: '2-digit',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatValue(val: number): string {
  if (!Number.isFinite(val)) return '-'
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(val)
}

function buildSyncPayload() {
  const payload: { fromDate?: string; toDate?: string } = {}
  if (backfillFrom.value) payload.fromDate = backfillFrom.value
  if (backfillTo.value) payload.toDate = backfillTo.value
  return payload
}

async function refreshAll() {
  try {
    await Promise.all([store.fetchIndicators(), store.fetchSyncLogs()])
  } catch (err: any) {
    $q.notify({ type: 'negative', message: err?.message || t('invest.indicators.notify.loadFailed') })
  }
}

function openCreateDialog() {
  editingId.value = null
  Object.assign(form, {
    code: '',
    name: '',
    nameEn: '',
    category: 'COMMODITY',
    sourceType: 'YAHOO',
    sourceSymbol: '',
    frequency: 'DAILY',
    unit: '',
    color: '#2563EB',
    description: '',
    sortOrder: 100,
    isActive: true,
  })
  isFormOpen.value = true
}

function openEditDialog(row: InvestIndicatorRecord) {
  editingId.value = row.id
  Object.assign(form, {
    code: row.code,
    name: row.name,
    nameEn: row.nameEn ?? '',
    category: row.category,
    sourceType: row.sourceType,
    sourceSymbol: row.sourceSymbol,
    frequency: row.frequency,
    unit: row.unit,
    color: row.color,
    description: row.description ?? '',
    sortOrder: row.sortOrder,
    isActive: row.isActive,
  })
  isFormOpen.value = true
}

async function saveIndicator() {
  if (!form.code.trim() || !form.name.trim()) {
    $q.notify({ type: 'warning', message: t('validation.required') })
    return
  }
  isSavingIndicator.value = true
  try {
    if (editingId.value) {
      const { code: _ignored, ...rest } = form
      await investApi.updateIndicator(editingId.value, rest)
    } else {
      await investApi.createIndicator({ ...form, code: form.code.trim().toUpperCase() })
    }
    $q.notify({ type: 'positive', message: t('invest.indicators.notify.saved') })
    isFormOpen.value = false
    await store.fetchIndicators()
  } catch (err: any) {
    $q.notify({ type: 'negative', message: err?.response?.data?.message || err?.message })
  } finally {
    isSavingIndicator.value = false
  }
}

async function toggleActive(row: InvestIndicatorRecord, nextActive: boolean) {
  try {
    await investApi.updateIndicator(row.id, { isActive: nextActive })
    await store.fetchIndicators()
  } catch (err: any) {
    $q.notify({ type: 'negative', message: err?.response?.data?.message || err?.message })
  }
}

function confirmDelete(row: InvestIndicatorRecord) {
  $q.dialog({
    title: t('common.delete'),
    message: t('invest.indicators.confirmDelete', { name: row.name }),
    cancel: { flat: true, label: t('common.cancel') },
    ok: { color: 'negative', label: t('common.delete') },
  }).onOk(async () => {
    try {
      await investApi.deleteIndicator(row.id)
      $q.notify({ type: 'positive', message: t('invest.indicators.notify.deleted') })
      await refreshAll()
    } catch (err: any) {
      $q.notify({ type: 'negative', message: err?.response?.data?.message || err?.message })
    }
  })
}

async function handleSyncAll() {
  isSyncingAll.value = true
  try {
    const res = await investApi.syncAll(buildSyncPayload())
    $q.notify({
      type: res.failed > 0 ? 'warning' : 'positive',
      message: t('invest.indicators.notify.syncAllDone', {
        succeeded: res.succeeded,
        failed: res.failed,
        skipped: res.skipped,
      }),
    })
    await refreshAll()
  } catch (err: any) {
    $q.notify({
      type: 'negative',
      message: t('invest.indicators.notify.syncFailed', { message: err?.response?.data?.message || err?.message }),
    })
  } finally {
    isSyncingAll.value = false
  }
}

async function handleSyncOne(row: InvestIndicatorRecord) {
  syncingIndicatorId.value = row.id
  try {
    const res = await investApi.syncOne(row.id, buildSyncPayload())
    if (res.status === 'FAILED') {
      $q.notify({
        type: 'negative',
        message: t('invest.indicators.notify.syncFailed', { message: res.error || res.message }),
      })
    } else {
      $q.notify({
        type: 'positive',
        message: t('invest.indicators.notify.syncOneDone', {
          code: res.code,
          upserted: res.upsertedCount,
        }),
      })
    }
    await refreshAll()
  } catch (err: any) {
    $q.notify({
      type: 'negative',
      message: t('invest.indicators.notify.syncFailed', { message: err?.response?.data?.message || err?.message }),
    })
  } finally {
    syncingIndicatorId.value = null
  }
}

async function openValuesDialog(row: InvestIndicatorRecord) {
  activeIndicator.value = row
  manualForm.obsDate = new Date().toISOString().slice(0, 10)
  manualForm.value = 0
  manualForm.note = ''
  isValuesOpen.value = true
  await loadIndicatorValues()
}

async function loadIndicatorValues() {
  if (!activeIndicator.value) return
  isLoadingValues.value = true
  try {
    indicatorValues.value = await investApi.listValues(activeIndicator.value.id, { limit: 300 })
  } catch (err: any) {
    $q.notify({ type: 'negative', message: err?.message || t('invest.indicators.notify.loadFailed') })
  } finally {
    isLoadingValues.value = false
  }
}

function prefillManualForm(row: IndicatorValueRecord) {
  manualForm.obsDate = row.obsDate
  manualForm.value = row.value
  manualForm.note = row.note ?? ''
}

async function saveManualValue() {
  if (!activeIndicator.value || !manualForm.obsDate) return
  isSavingValue.value = true
  try {
    await investApi.upsertValue(activeIndicator.value.id, {
      obsDate: manualForm.obsDate,
      value: Number(manualForm.value),
      note: manualForm.note || null,
    })
    $q.notify({ type: 'positive', message: t('invest.indicators.notify.valueSaved') })
    await Promise.all([loadIndicatorValues(), store.fetchIndicators()])
  } catch (err: any) {
    $q.notify({ type: 'negative', message: err?.response?.data?.message || err?.message })
  } finally {
    isSavingValue.value = false
  }
}

function confirmDeleteValue(row: IndicatorValueRecord) {
  if (!activeIndicator.value) return
  const indicatorId = activeIndicator.value.id
  $q.dialog({
    title: t('common.delete'),
    message: t('invest.indicators.confirmDeleteValue', { date: row.obsDate }),
    cancel: { flat: true, label: t('common.cancel') },
    ok: { color: 'negative', label: t('common.delete') },
  }).onOk(async () => {
    try {
      await investApi.deleteValue(indicatorId, row.id)
      $q.notify({ type: 'positive', message: t('invest.indicators.notify.valueDeleted') })
      await Promise.all([loadIndicatorValues(), store.fetchIndicators()])
    } catch (err: any) {
      $q.notify({ type: 'negative', message: err?.response?.data?.message || err?.message })
    }
  })
}

onMounted(() => {
  void refreshAll()
})
</script>
