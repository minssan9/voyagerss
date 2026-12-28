<template>
  <WorkschdPage
    :title="t('moduleSettings.workschdTitle')"
    :subtitle="t('moduleSettings.workschdSubtitle')"
    test-id="workschd-settings"
  >
    <template #actions>
      <q-btn
        class="workschd-btn"
        unelevated
        no-caps
        dense
        icon="save"
        :label="t('systemConfig.saveAll')"
        :loading="saving"
        data-testid="workschd-settings-save"
        @click="savePage"
      />
    </template>

    <q-banner v-if="loadError" class="bg-negative text-white q-mb-md" rounded>{{ loadError }}</q-banner>
    <q-card flat bordered>
      <q-card-section class="admin-config-card">
        <div class="text-caption text-grey-7">{{ t('moduleSettings.workschdHint') }}</div>
      </q-card-section>
      <q-separator />
      <q-card-section>
        <ConfigFieldGrid :items="catalog" :values="values" :secrets="secrets" @update="setValue" @secret="setSecret" />
      </q-card-section>
    </q-card>
  </WorkschdPage>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import ConfigFieldGrid from '@/components/admin/ConfigFieldGrid.vue'
import { useConfigEditor } from '@/composables/useConfigEditor'

const KEYS = [
  'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED',
  'WORKSCHD_SCRAPER_ENABLED',
  'WORKSCHD_SCRAPER_CRON',
  'WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON',
]

const { t } = useI18n()
const $q = useQuasar()
const { catalog, values, secrets, loadError, saving, load, save } = useConfigEditor()

function setValue(key: string, value: string) {
  values[key] = value
}
function setSecret(key: string, value: string) {
  secrets[key] = value
}

async function loadPage() {
  loadError.value = ''
  try {
    await load(['workschd', 'scraper'], KEYS)
  } catch (e: unknown) {
    loadError.value = e instanceof Error ? e.message : String(e)
  }
}

async function savePage() {
  const rawJson = (values.WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON ?? '').trim()
  if (rawJson) {
    try {
      JSON.parse(rawJson)
    } catch {
      $q.notify({ type: 'negative', message: t('moduleSettings.invalidJson') })
      return
    }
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
