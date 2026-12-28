<template>
  <AdminPage
    :title="t('systemConfig.title')"
    :subtitle="t('systemConfig.subtitle')"
    test-id="admin-system-config"
  >
    <template #actions>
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
      <q-tabs v-model="tab" dense no-caps align="left" indicator-color="primary" class="text-primary">
        <q-tab name="integrations" :label="t('systemConfig.tabs.integrations')" data-testid="admin-config-tab-integrations" />
        <q-tab name="collection" :label="t('systemConfig.tabs.collection')" data-testid="admin-config-tab-collection" />
        <q-tab name="site" :label="t('systemConfig.tabs.site')" data-testid="admin-config-tab-site" />
        <q-tab name="payment" :label="t('systemConfig.tabs.payment')" data-testid="admin-config-tab-payment" />
        <q-tab name="security" :label="t('systemConfig.tabs.security')" data-testid="admin-config-tab-security" />
      </q-tabs>
    </template>

    <q-banner v-if="loadError" class="bg-negative text-white q-mb-md" rounded>
      {{ loadError }}
    </q-banner>

    <div v-if="tab === 'integrations'">
      <q-card flat bordered class="q-mb-md">
        <q-card-section class="admin-config-card">
          <div>
            <div class="text-subtitle2">{{ t('systemConfig.smtpSection') }}</div>
            <div class="text-caption text-grey-7">{{ t('systemConfig.smtpHint') }}</div>
          </div>
          <div class="row q-gutter-sm">
            <q-btn unelevated no-caps dense color="primary" :label="t('systemConfig.saveSmtp')" :loading="saving" data-testid="admin-smtp-save" @click="saveTab(smtpItems)" />
            <q-btn outline no-caps dense :label="t('systemConfig.test')" :loading="testingId === 'smtp'" data-testid="admin-integration-test-smtp" @click="runTest('smtp')" />
          </div>
        </q-card-section>
        <q-separator />
        <q-card-section>
          <ConfigFieldGrid :items="smtpItems" :values="values" :secrets="secrets" @update="setValue" @secret="setSecret" />
        </q-card-section>
      </q-card>

      <q-card flat bordered>
        <q-card-section>
          <div class="text-subtitle2">{{ t('systemConfig.integrationsSection') }}</div>
          <div class="text-caption text-grey-7">{{ t('systemConfig.integrationsHint') }}</div>
        </q-card-section>
        <q-separator />
        <q-list dense>
          <q-item v-for="item in integrations" :key="item.id">
            <q-item-section>
              <q-item-label>{{ t(`systemConfig.integration.${item.id}`) }}</q-item-label>
              <q-item-label caption>
                {{ item.configured ? t('systemConfig.configured') : t('systemConfig.notConfigured') }}
                · {{ item.source === 'db' ? t('systemConfig.sourceDb') : t('systemConfig.sourceEnv') }}
              </q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-btn
                outline
                dense
                no-caps
                :label="t('systemConfig.test')"
                :loading="testingId === item.id"
                :data-testid="`admin-integration-test-${item.id}`"
                @click="runTest(item.id)"
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </div>

    <q-card v-else flat bordered>
      <q-card-section class="admin-config-card">
        <div class="text-caption text-grey-7">{{ t('systemConfig.editHint') }}</div>
        <q-btn unelevated no-caps dense color="primary" :label="t('systemConfig.saveAll')" :loading="saving" @click="saveTab(tabCatalog)" />
      </q-card-section>
      <q-separator />
      <q-card-section>
        <ConfigFieldGrid :items="tabCatalog" :values="values" :secrets="secrets" @update="setValue" @secret="setSecret" />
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
import { useConfigEditor } from '@/composables/useConfigEditor'
import {
  ensureConfigCatalog,
  fetchIntegrations,
  reloadSystemConfig,
  testIntegration,
  type ConfigCatalogItem,
  type IntegrationStatus,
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
const tab = ref('integrations')
const integrations = ref<IntegrationStatus[]>([])
const reloading = ref(false)
const testingId = ref('')
const { catalog, values, secrets, loadError, saving, load, save } = useConfigEditor()

const TAB_CATEGORIES: Record<string, string[]> = {
  collection: ['finance', 'primary_data', 'scheduler', 'dart_alert'],
  site: ['app', 'frontend', 'docs', 'oauth2'],
  payment: ['payment', 'frontend'],
  security: ['security', 'jwt', 'logging', 'cache', 'sms', 'telegram', 'notifications', 'ai'],
}

const platformCatalog = computed(() => catalog.value.filter((item) => !MODULE_KEYS.has(item.key)))
const smtpItems = computed(() => platformCatalog.value.filter((item) => item.category === 'smtp'))

const tabCatalog = computed(() => {
  const cats = TAB_CATEGORIES[tab.value] ?? []
  return platformCatalog.value.filter((item) => {
    if (!cats.includes(item.category)) return false
    if (tab.value === 'payment') return item.category === 'payment' || item.key.startsWith('PADDLE_')
    if (tab.value === 'site') return !item.key.startsWith('PADDLE_')
    return true
  })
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
    await ensureConfigCatalog([])
    await load([])
    integrations.value = (await fetchIntegrations()).filter((item) => item.id !== 'smtp')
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

async function runTest(id: string) {
  testingId.value = id
  try {
    const result = await testIntegration(id)
    $q.notify({ type: result.ok ? 'positive' : 'negative', message: result.message })
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.testError') })
  } finally {
    testingId.value = ''
  }
}

async function reloadCache() {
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
