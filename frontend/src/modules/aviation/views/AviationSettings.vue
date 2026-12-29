<template>
  <q-page class="admin-page" data-testid="aviation-settings">
    <div class="admin-page__inner">
      <header class="admin-page__header">
        <div>
          <h1 class="admin-page__title">{{ t('moduleSettings.aviationTitle') }}</h1>
          <p class="admin-page__subtitle">{{ t('moduleSettings.aviationSubtitle') }}</p>
        </div>
      </header>
      <q-banner v-if="loadError" class="bg-negative text-white q-mb-md" rounded>{{ loadError }}</q-banner>
      <q-card flat bordered>
        <q-card-section class="admin-config-card">
          <div class="text-caption text-grey-7">{{ t('moduleSettings.aviationHint') }}</div>
          <ConfigSaveActions :dirty="isDirty" :saving="saving" @save="savePage" @discard="discard()" />
        </q-card-section>
        <q-separator />
        <q-card-section>
          <ConfigFieldGrid :secret-configured="secretConfigured" :items="catalog" :values="values" :secrets="secrets" @update="setValue" @secret="setSecret" />
        </q-card-section>
      </q-card>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import ConfigFieldGrid from '@/components/admin/ConfigFieldGrid.vue'
import ConfigSaveActions from '@/components/admin/ConfigSaveActions.vue'
import { useConfigEditor } from '@/composables/useConfigEditor'

const { t } = useI18n()
const $q = useQuasar()
const { catalog, values, secrets, secretConfigured, loadError, saving, isDirty, load, save, discard } = useConfigEditor()

function setValue(key: string, value: string) {
  values[key] = value
}
function setSecret(key: string, value: string) {
  secrets[key] = value
}

async function loadPage() {
  loadError.value = ''
  try {
    await load(['app'], ['BASE_PATH'])
  } catch (e: unknown) {
    loadError.value = e instanceof Error ? e.message : String(e)
  }
}

async function savePage() {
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
