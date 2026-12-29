<template>
  <WorkschdPage
    :title="t('moduleSettings.workschdTitle')"
    :subtitle="t('moduleSettings.workschdSubtitle')"
    test-id="workschd-settings"
  >
    <template #actions>
      <q-btn
        flat
        no-caps
        dense
        color="secondary"
        icon="play_arrow"
        class="workschd-btn-tonal"
        :label="t('moduleSettings.runScraperNow')"
        :loading="runningScraper"
        data-testid="workschd-run-scraper"
        @click="runScraperNow"
      />
      <ConfigSaveActions :dirty="isDirty" :saving="saving" test-id="workschd-settings-save" @save="savePage" @discard="discard()" />
    </template>

    <q-banner v-if="loadError" class="bg-negative text-white q-mb-md" rounded>{{ loadError }}</q-banner>

    <!-- Basic Toggles / Standard Settings -->
    <q-card flat bordered class="q-mb-md">
      <q-card-section class="admin-config-card">
        <div>
          <div class="workschd-section-title q-mb-none">{{ t('moduleSettings.basicSettingsTitle') }}</div>
          <div class="text-caption text-grey-7">{{ t('moduleSettings.workschdHint') }}</div>
        </div>
        <q-chip
          v-if="scraperStatus"
          dense
          :color="scraperStatus.isRunning ? 'orange' : 'teal'"
          text-color="white"
          size="sm"
          icon="schedule"
        >
          {{ scraperStatus.isRunning ? t('moduleSettings.scraperRunning') : t('moduleSettings.scraperIdle') }}
        </q-chip>
      </q-card-section>
      <q-separator />
      <q-card-section>
        <ConfigFieldGrid :secret-configured="secretConfigured" :items="basicCatalog" :values="values" :secrets="secrets" @update="setValue" @secret="setSecret" />
      </q-card-section>
    </q-card>

    <!-- Dedicated Cron Schedule Builder -->
    <q-card v-if="hasCronKey" flat bordered class="q-mb-md">
      <q-card-section>
        <div class="workschd-section-title">
          <q-icon name="schedule" size="18px" color="primary" />
          {{ t('moduleSettings.cronScheduleTitle') }}
        </div>
        <p class="text-caption text-grey-7 q-mt-none q-mb-sm">
          {{ t('moduleSettings.cronScheduleHint') }}
        </p>

        <div class="workschd-crud-bar__chips q-mb-md" role="group" :aria-label="t('moduleSettings.cronScheduleTitle')">
          <button
            v-for="preset in SCRAPER_CRON_PRESETS"
            :key="preset.expression"
            type="button"
            class="workschd-crud-chip workschd-crud-chip--subtle"
            :class="{ 'workschd-crud-chip--active': (values.WORKSCHD_SCRAPER_CRON || '').trim() === preset.expression }"
            @click="values.WORKSCHD_SCRAPER_CRON = preset.expression"
          >
            {{ t(preset.labelKey) }}
          </button>
        </div>

        <q-input
          v-model="values.WORKSCHD_SCRAPER_CRON"
          outlined
          dense
          stack-label
          :label="t('moduleSettings.cronExpressionLabel')"
          placeholder="*/30 * * * *"
          input-class="font-mono"
        />

        <div class="workschd-cron-preview q-mt-sm">
          <q-icon :name="nextCronRun ? 'event_available' : 'error_outline'" :color="nextCronRun ? 'teal' : 'negative'" size="18px" />
          <span v-if="nextCronRun">
            {{ t('moduleSettings.cronNextRun', { time: formattedNextCronRun }) }}
          </span>
          <span v-else class="text-negative">
            {{ t('moduleSettings.cronInvalid') }}
          </span>
        </div>
      </q-card-section>
    </q-card>

    <!-- Dedicated Listing URL Overrides Key-Value Editor -->
    <q-card v-if="hasOverridesKey" flat bordered>
      <q-card-section>
        <div class="workschd-detail-header q-mb-sm">
          <div>
            <div class="workschd-section-title q-mb-none">
              <q-icon name="link" size="18px" color="primary" />
              {{ t('moduleSettings.urlOverridesTitle') }}
            </div>
            <div class="text-caption text-grey-7">{{ t('moduleSettings.urlOverridesHint') }}</div>
          </div>
          <div class="row items-center q-gutter-xs">
            <q-btn
              flat
              dense
              no-caps
              color="grey-7"
              :icon="showRawJson ? 'view_list' : 'code'"
              :label="showRawJson ? t('moduleSettings.visualEditor') : t('moduleSettings.rawJsonMode')"
              @click="toggleJsonMode"
            />
            <q-btn
              v-if="!showRawJson"
              flat
              dense
              no-caps
              class="workschd-btn-tonal"
              icon="add"
              :label="t('moduleSettings.addOverrideRow')"
              @click="addOverrideRow"
            />
          </div>
        </div>

        <template v-if="showRawJson">
          <q-input
            v-model="values.WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON"
            type="textarea"
            outlined
            rows="6"
            autogrow
            input-class="font-mono"
            placeholder='{"병원명": "https://..."}'
          />
        </template>

        <template v-else>
          <div v-if="overrideRows.length === 0" class="workschd-empty q-py-md">
            <q-icon name="link_off" size="30px" />
            <div>{{ t('moduleSettings.noOverrideRows') }}</div>
          </div>
          <div v-else class="workschd-kv-list">
            <div v-for="(row, index) in overrideRows" :key="index" class="workschd-kv-row">
              <q-input
                v-model="row.key"
                outlined
                dense
                :label="t('moduleSettings.overrideKeyLabel')"
                class="workschd-kv-row__key"
                @update:model-value="syncRowsToJson"
              />
              <q-input
                v-model="row.url"
                outlined
                dense
                type="url"
                :label="t('moduleSettings.overrideUrlLabel')"
                class="workschd-kv-row__val"
                @update:model-value="syncRowsToJson"
              />
              <q-btn
                flat
                round
                color="negative"
                icon="delete"
                :aria-label="t('common.delete')"
                @click="removeOverrideRow(index)"
              />
            </div>
          </div>
        </template>
      </q-card-section>
    </q-card>
  </WorkschdPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar, date } from 'quasar'
import service from '@/api/common/axios-voyagerss'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import ConfigFieldGrid from '@/components/admin/ConfigFieldGrid.vue'
import ConfigSaveActions from '@/components/admin/ConfigSaveActions.vue'
import { useConfigEditor } from '@/composables/useConfigEditor'
import { SCRAPER_CRON_PRESETS, getNextCronRun } from '@/modules/workschd/utils/cron-preview'

const CRON_KEY = 'WORKSCHD_SCRAPER_CRON'
const OVERRIDES_KEY = 'WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON'
const KEYS = [
  'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED',
  'WORKSCHD_SCRAPER_ENABLED',
  CRON_KEY,
  OVERRIDES_KEY,
]

interface OverrideRow {
  key: string
  url: string
}

const { t } = useI18n()
const $q = useQuasar()
const { catalog, values, secrets, secretConfigured, loadError, saving, isDirty, load, save, discard } = useConfigEditor()

const showRawJson = ref(false)
const overrideRows = ref<OverrideRow[]>([])
const runningScraper = ref(false)
const scraperStatus = ref<{ isRunning?: boolean; lastRunAt?: string | null } | null>(null)

const basicCatalog = computed(() =>
  catalog.value.filter((item) => item.key !== CRON_KEY && item.key !== OVERRIDES_KEY),
)
const hasCronKey = computed(() => catalog.value.some((item) => item.key === CRON_KEY))
const hasOverridesKey = computed(() => catalog.value.some((item) => item.key === OVERRIDES_KEY))

const nextCronRun = computed(() => {
  const expr = (values[CRON_KEY] ?? '').trim()
  if (!expr) return null
  return getNextCronRun(expr)
})

const formattedNextCronRun = computed(() =>
  nextCronRun.value ? date.formatDate(nextCronRun.value, 'YYYY-MM-DD HH:mm') : '-',
)

function setValue(key: string, value: string) {
  values[key] = value
}

function setSecret(key: string, value: string) {
  secrets[key] = value
}

function parseJsonToRows(raw: string): boolean {
  const trimmed = (raw || '').trim()
  if (!trimmed) {
    overrideRows.value = []
    return true
  }
  try {
    const parsed = JSON.parse(trimmed)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false
    overrideRows.value = Object.entries(parsed).map(([key, url]) => ({
      key,
      url: String(url ?? ''),
    }))
    return true
  } catch {
    return false
  }
}

function syncRowsToJson() {
  const obj: Record<string, string> = {}
  for (const row of overrideRows.value) {
    const k = row.key.trim()
    const u = row.url.trim()
    if (k) obj[k] = u
  }
  values[OVERRIDES_KEY] = Object.keys(obj).length > 0 ? JSON.stringify(obj, null, 2) : ''
}

function addOverrideRow() {
  overrideRows.value.push({ key: '', url: '' })
}

function removeOverrideRow(index: number) {
  overrideRows.value.splice(index, 1)
  syncRowsToJson()
}

function toggleJsonMode() {
  if (showRawJson.value) {
    if (!parseJsonToRows(values[OVERRIDES_KEY] ?? '')) {
      $q.notify({ type: 'negative', message: t('moduleSettings.invalidJson') })
      return
    }
    showRawJson.value = false
  } else {
    syncRowsToJson()
    showRawJson.value = true
  }
}

async function fetchScraperStatus() {
  try {
    const res = await service.get('/workschd/scraper/status')
    scraperStatus.value = res?.data ?? null
  } catch {
    scraperStatus.value = null
  }
}

async function runScraperNow() {
  runningScraper.value = true
  try {
    await service.post('/workschd/scrape')
    $q.notify({ type: 'positive', message: t('moduleSettings.scraperRunSuccess') })
    await fetchScraperStatus()
  } catch (e: any) {
    $q.notify({
      type: 'negative',
      message: e?.response?.data?.message || t('moduleSettings.scraperRunFailed'),
    })
  } finally {
    runningScraper.value = false
  }
}

async function loadPage() {
  loadError.value = ''
  try {
    await load(['workschd', 'scraper'], KEYS)
    if (!parseJsonToRows(values[OVERRIDES_KEY] ?? '')) {
      showRawJson.value = true
    }
  } catch (e: unknown) {
    loadError.value = e instanceof Error ? e.message : String(e)
  }
  void fetchScraperStatus()
}

async function savePage() {
  if (hasOverridesKey.value) {
    if (!showRawJson.value) {
      syncRowsToJson()
    } else {
      const rawJson = (values[OVERRIDES_KEY] ?? '').trim()
      if (rawJson) {
        try {
          JSON.parse(rawJson)
        } catch {
          $q.notify({ type: 'negative', message: t('moduleSettings.invalidJson') })
          return
        }
      }
    }
  }
  if (hasCronKey.value && (values[CRON_KEY] ?? '').trim() && !nextCronRun.value) {
    $q.notify({ type: 'negative', message: t('moduleSettings.cronInvalid') })
    return
  }
  try {
    await save()
    $q.notify({ type: 'positive', message: t('systemConfig.saveSuccess') })
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.saveError') })
  }
}

onMounted(() => {
  void loadPage()
})
</script>
