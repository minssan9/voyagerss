<template>
  <AdminPage
    :title="t('integrationsAdmin.title')"
    :subtitle="t('integrationsAdmin.subtitle')"
    test-id="admin-integrations"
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
      <q-tabs v-model="tab" dense no-caps align="left" outside-arrows mobile-arrows indicator-color="primary" class="text-primary">
        <q-tab
          v-for="name in tabs"
          :key="name"
          :name="name"
          :label="t(`integrationsAdmin.tabs.${name}`)"
          :alert="hasChanges(name) ? 'warning' : false"
          :data-testid="`admin-integrations-tab-${name}`"
        />
      </q-tabs>
    </template>

    <q-banner v-if="loadError" class="bg-negative text-white q-mb-md" rounded>
      {{ loadError }}
    </q-banner>

    <q-card flat bordered class="q-mb-md admin-config-toolbar">
      <q-card-section class="admin-config-card">
        <div class="admin-config-card__meta">
          <div class="text-caption text-grey-7">{{ t('systemConfig.editHint') }} {{ t('integrationsAdmin.testSavedHint') }}</div>
        </div>
        <ConfigSaveActions
          :dirty="tabDirty"
          :saving="saving"
          :test-id="`admin-integrations-save-${tab}`"
          @save="saveTab(tabCatalog)"
          @discard="discard(tabCatalog)"
        >
          <q-btn
            outline
            no-caps
            dense
            icon="play_arrow"
            :label="t('integrationsAdmin.testAll')"
            :loading="testingAll"
            :disable="!tabTestIds.length"
            data-testid="admin-integrations-test-all"
            @click="runTestAll"
          />
        </ConfigSaveActions>
      </q-card-section>
    </q-card>

    <div v-if="loading" class="q-pa-lg text-center">
      <q-spinner color="primary" size="32px" />
    </div>

    <div v-else class="integration-services">
      <IntegrationServiceCard
        v-for="group in tabGroups"
        :key="group.id"
        :integration-id="group.id"
        :title="t(`systemConfig.integration.${group.id}`)"
        :items="group.items"
        :values="values"
        :secrets="secrets"
        :secret-configured="secretConfigured"
        :status="statusFor(group.id)"
        :loading="testingIds.includes(group.id)"
        :test-result="testResults[group.id] ?? null"
        @test="runTest(group.id)"
        @notify="runTest(group.id, true)"
        @update="setValue"
        @secret="setSecret"
      />
      <q-card v-if="aiprExtraItems.length" flat bordered class="q-mb-md">
        <q-card-section>
          <div class="text-subtitle2">{{ t('integrationsAdmin.aiprGeneral') }}</div>
        </q-card-section>
        <q-separator />
        <q-card-section>
          <ConfigFieldGrid
            :items="aiprExtraItems"
            :values="values"
            :secrets="secrets"
            :secret-configured="secretConfigured"
            @update="setValue"
            @secret="setSecret"
          />
        </q-card-section>
      </q-card>
    </div>

    <q-card v-if="tab === 'aipr'" flat bordered class="q-mt-md">
      <q-card-section>
        <div class="text-subtitle2">{{ t('integrationsAdmin.gitProviders') }}</div>
        <div class="text-caption text-grey-7">{{ t('integrationsAdmin.gitProvidersHint') }}</div>
      </q-card-section>
      <q-separator />
      <q-card-section class="q-pa-none">
        <AiprProviders ref="gitProviders" platform />
      </q-card-section>
    </q-card>
  </AdminPage>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import AdminPage from '@/views/admin/AdminPage.vue'
import ConfigFieldGrid from '@/components/admin/ConfigFieldGrid.vue'
import ConfigSaveActions from '@/components/admin/ConfigSaveActions.vue'
import IntegrationServiceCard from '@/components/admin/IntegrationServiceCard.vue'
import AiprProviders from '@/modules/aipr/views/AiprProviders.vue'
import { useConfigEditor } from '@/composables/useConfigEditor'
import { INTEGRATION_MANAGED_KEYS, keysForIntegrationTab, type IntegrationTabId } from '@/config/integration-tabs'
import { keysForIntegrationGroup, tabTestIds as tabTestIdList } from '@/config/integration-groups'
import {
  fetchIntegrations,
  reloadSystemConfig,
  testIntegration,
  type ConfigCatalogItem,
  type IntegrationStatus,
  type IntegrationTestResult,
} from '@/modules/workschd/api/api-system-config'

const AIPR_EXTRA = ['JWT_REFRESH_TTL', 'AIPR_AGENT_PROVIDER', 'WIDGET_ORIGIN_ALLOWLIST', 'ADMIN_URL', 'API_URL']

const { t } = useI18n()
const $q = useQuasar()
const tabs: IntegrationTabId[] = ['global', 'aipr', 'vision', 'collection']
const tab = ref<IntegrationTabId>('global')
const gitProviders = ref<InstanceType<typeof AiprProviders> | null>(null)

function hasChanges(name: IntegrationTabId): boolean {
  const keys = keysForIntegrationTab(name)
  return catalog.value.some((item) => keys.has(item.key) && changed(item))
}
const integrations = ref<IntegrationStatus[]>([])
const reloading = ref(false)
const testingIds = ref<string[]>([])
const testingAll = ref(false)
const testResults = reactive<Record<string, IntegrationTestResult>>({})
const {
  catalog,
  values,
  secrets,
  secretConfigured,
  loadError,
  saving,
  loading,
  load,
  save,
  discard,
  changed,
  confirmDiscard,
} = useConfigEditor()

const tabCatalog = computed(() => {
  const allow = keysForIntegrationTab(tab.value)
  return catalog.value.filter((item) => allow.has(item.key))
})

const tabDirty = computed(() => tabCatalog.value.some(changed))

const tabTestIds = computed(() => tabTestIdList(tab.value))

const tabGroups = computed(() =>
  tabTestIds.value.map((id) => {
    const keys = new Set(keysForIntegrationGroup(id))
    return {
      id,
      items: tabCatalog.value.filter((item) => keys.has(item.key)),
    }
  }),
)

const aiprExtraItems = computed(() => {
  if (tab.value !== 'aipr') return []
  const grouped = new Set(tabTestIds.value.flatMap((id) => keysForIntegrationGroup(id)))
  return tabCatalog.value.filter((item) => AIPR_EXTRA.includes(item.key) && !grouped.has(item.key))
})

function setValue(key: string, value: string) {
  values[key] = value
}

function setSecret(key: string, value: string) {
  secrets[key] = value
}

function statusFor(id: string): IntegrationStatus {
  return (
    integrations.value.find((item) => item.id === id) ?? {
      id,
      configured: false,
      source: 'env',
    }
  )
}

async function loadIntegrationsOnly() {
  integrations.value = await fetchIntegrations()
}

async function loadPage() {
  loadError.value = ''
  try {
    await load([], [...INTEGRATION_MANAGED_KEYS])
    await loadIntegrationsOnly()
  } catch (e: unknown) {
    loadError.value = e instanceof Error ? e.message : String(e)
  }
}

async function saveTab(items: ConfigCatalogItem[]) {
  try {
    const modified = items.filter(changed)
    await save(items)
    for (const group of tabGroups.value) {
      if (group.items.some((item) => modified.includes(item))) delete testResults[group.id]
    }
    $q.notify({ type: 'positive', message: t('systemConfig.saveSuccess') })
    await loadIntegrationsOnly()
  } catch (e: unknown) {
    $q.notify({ type: 'negative', message: e instanceof Error ? e.message : t('systemConfig.saveError') })
  }
}

async function runTest(id: string, notify = false) {
  if (testingIds.value.includes(id)) return
  testingIds.value = [...testingIds.value, id]
  try {
    testResults[id] = await testIntegration(id, notify)
  } catch (e: unknown) {
    testResults[id] = {
      id,
      ok: false,
      message: e instanceof Error ? e.message : t('systemConfig.testError'),
      testedAt: new Date().toLocaleString(),
    }
  } finally {
    testingIds.value = testingIds.value.filter((item) => item !== id)
  }
}

async function runTestAll() {
  testingAll.value = true
  try {
    await Promise.all([
      ...tabTestIds.value.map((id) => runTest(id)),
      tab.value === 'aipr' ? gitProviders.value?.testAll() : undefined,
    ])
  } finally {
    testingAll.value = false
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