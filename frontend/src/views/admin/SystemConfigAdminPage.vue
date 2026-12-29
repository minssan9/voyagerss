<template>
  <AdminPage
    :title="t('systemConfig.title')"
    :subtitle="t('systemConfig.subtitle')"
    test-id="admin-system-config"
  >
    <template #actions>
      <q-btn outline no-caps dense icon="playlist_add" :label="t('systemConfig.ensureDefaults')" :loading="ensuring" @click="ensureDefaults" />
      <q-btn
        unelevated
        no-caps
        dense
        icon="link"
        :label="t('integrationsAdmin.openLink')"
        to="/admin/integrations"
      />
      <q-btn
        unelevated
        no-caps
        dense
        icon="refresh"
        :label="t('systemConfig.reloadCache')"
        :loading="reloading"
        @click="reloadCache"
      />
    </template>
    <template #toolbar>
      <q-tabs
        v-model="tab"
        dense
        no-caps
        align="left"
        outside-arrows
        mobile-arrows
        indicator-color="primary"
        class="text-primary"
      >
        <q-tab name="collection" :label="t('systemConfig.tabs.collection')" data-testid="admin-config-tab-collection" />
        <q-tab name="site" :label="t('systemConfig.tabs.site')" data-testid="admin-config-tab-site" />
        <q-tab name="security" :label="t('systemConfig.tabs.security')" data-testid="admin-config-tab-security" />
        <q-tab name="all" :label="t('systemConfig.tabs.all')" data-testid="admin-config-tab-all" />
      </q-tabs>
    </template>

    <q-banner v-if="loadError" class="bg-negative text-white q-mb-md" rounded>
      {{ loadError }}
    </q-banner>

    <AdminCrudTable
      v-if="tab === 'all'"
      :api="configApi"
      :fields="configFields"
      :columns="configColumns"
      row-key="key"
    />

    <q-card v-else flat bordered>
      <q-card-section class="admin-config-card">
        <div class="admin-config-card__meta">
          <div class="text-caption text-grey-7">{{ t('systemConfig.editHint') }}</div>
        </div>
        <ConfigSaveActions :dirty="tabCatalog.some(changed)" :saving="saving" @save="saveTab(tabCatalog)" @discard="discard(tabCatalog)" />
      </q-card-section>
      <q-separator />
      <q-card-section>
        <ConfigFieldGrid :secret-configured="secretConfigured" :items="tabCatalog" :values="values" :secrets="secrets" @update="setValue" @secret="setSecret" />
      </q-card-section>
    </q-card>
  </AdminPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import AdminPage from '@/views/admin/AdminPage.vue'
import ConfigFieldGrid from '@/components/admin/ConfigFieldGrid.vue'
import AdminCrudTable from '@/components/admin/AdminCrudTable.vue'
import ConfigSaveActions from '@/components/admin/ConfigSaveActions.vue'
import { adminConfig, type AdminConfigEntry, type AdminField } from '@/api/system/api-admin'
import { INTEGRATION_MANAGED_KEYS } from '@/config/integration-tabs'
import { useConfigEditor } from '@/composables/useConfigEditor'
import {
  ensureConfigCatalog,
  reloadSystemConfig,
  type ConfigCatalogItem,
} from '@/modules/workschd/api/api-system-config'

const MODULE_KEYS = new Set([
  'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED',
  'WORKSCHD_SCRAPER_ENABLED',
  'WORKSCHD_SCRAPER_CRON',
  'WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON',
  'BASE_PATH',
  'CONSULTING_CONTACT_EMAIL',
  'COMPANY_NAME_EN',
  'COMPANY_CEO_EN',
  'COMPANY_BUSINESS_REG_NO',
  'COMPANY_ADDRESS_EN',
  'COMPANY_PHONE',
])

const { t } = useI18n()
const $q = useQuasar()
const tab = ref('collection')
const reloading = ref(false)
const ensuring = ref(false)
const { catalog, values, secrets, secretConfigured, loadError, saving, load, save, discard, changed, confirmDiscard } = useConfigEditor()

const TAB_CATEGORIES: Record<string, string[]> = {
  collection: ['primary_data', 'scheduler', 'dart_alert'],
  site: ['app', 'frontend', 'docs'],
  security: ['security', 'jwt', 'logging', 'cache'],
}

const platformCatalog = computed(() =>
  catalog.value.filter((item) => !MODULE_KEYS.has(item.key) && !INTEGRATION_MANAGED_KEYS.has(item.key)),
)

const tabCatalog = computed(() => {
  const cats = TAB_CATEGORIES[tab.value] ?? []
  return platformCatalog.value.filter((item) => cats.includes(item.category))
})

function setValue(key: string, value: string) {
  values[key] = value
}

function setSecret(key: string, value: string) {
  secrets[key] = value
}

async function loadPage() {
  loadError.value = ''
  try {
    await load([])
  } catch (e: unknown) {
    loadError.value = e instanceof Error ? e.message : String(e)
  }
}

async function saveTab(items: ConfigCatalogItem[]) {
  try {
    await save(items)
    $q.notify({ type: 'positive', message: t('systemConfig.saveSuccess') })
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.saveError') })
  }
}

const configColumns = computed(() => [
  { name: 'key', label: t('systemConfig.columns.key') },
  { name: 'category', label: t('systemConfig.columns.category') },
  { name: 'value', label: t('systemConfig.columns.value') },
  { name: 'description', label: t('systemConfig.columns.description') },
  { name: 'updatedBy', label: t('systemConfig.columns.updatedBy') },
])

function configFields(row?: AdminConfigEntry): AdminField[] {
  return [
    { name: 'key', label: t('systemConfig.columns.key'), required: true, createOnly: true, hint: t('systemConfig.hints.keyFormat') },
    row?.isSecret
      ? { name: 'value', label: t('systemConfig.columns.value'), type: 'password', hint: t('systemConfig.hints.secretOptional') }
      : { name: 'value', label: t('systemConfig.columns.value') },
    { name: 'description', label: t('systemConfig.columns.description') },
    { name: 'isSecret', label: t('systemConfig.columns.isSecret'), type: 'bool', createOnly: true },
  ]
}

const configApi = {
  ...adminConfig,
  update: (id: string | number, body: Record<string, unknown>) =>
    adminConfig.update(id, Object.fromEntries(Object.entries(body).map(([k, v]) => [k, v ?? '']))),
}

async function ensureDefaults() {
  ensuring.value = true
  try {
    const created = await ensureConfigCatalog([])
    $q.notify({ type: 'positive', message: t('systemConfig.defaultsAdded', { count: created }) })
    await loadPage()
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.saveError') })
  } finally {
    ensuring.value = false
  }
}

async function reloadCache() {
  if (!confirmDiscard()) return
  reloading.value = true
  try {
    await reloadSystemConfig()
    $q.notify({ type: 'positive', message: t('systemConfig.reloadSuccess') })
    await loadPage()
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.reloadError') })
  } finally {
    reloading.value = false
  }
}

onMounted(() => {
  void loadPage()
})
</script>