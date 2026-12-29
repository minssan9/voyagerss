<template>
  <q-card flat bordered class="integration-service-card">
    <q-card-section class="integration-service-card__header">
      <div class="integration-service-card__title">
        <div class="text-subtitle2">{{ title }}</div>
        <div class="text-caption text-grey-7">
          {{ status.configured ? t('systemConfig.configured') : t('systemConfig.notConfigured') }}
          <template v-if="status.configured">· {{ status.source === 'db' ? t('systemConfig.sourceDb') : status.source === 'env' ? t('systemConfig.sourceEnv') : t('integrationsAdmin.sourceMixed') }}</template>
        </div>
      </div>
      <div class="admin-config-card__actions">
        <q-btn
          v-if="integrationId === 'smtp' || integrationId === 'slack'"
          flat
          dense
          no-caps
          :label="t('integrationsAdmin.sendTest')"
          :disable="loading"
          :data-testid="`admin-integration-notify-${integrationId}`"
          @click="$emit('notify')"
        />
        <q-btn
          outline
          dense
          no-caps
          :label="t('systemConfig.test')"
          :loading="loading"
          :data-testid="`admin-integration-test-${integrationId}`"
          @click="$emit('test')"
        />
      </div>
    </q-card-section>
    <q-separator />
    <q-card-section>
      <ConfigFieldGrid
        :items="items"
        :values="values"
        :secrets="secrets"
        :secret-configured="secretConfigured"
        @update="(k, v) => $emit('update', k, v)"
        @secret="(k, v) => $emit('secret', k, v)"
      />
    </q-card-section>
    <q-slide-transition>
      <div v-if="testResult">
        <q-separator />
        <q-card-section
          class="integration-service-card__result"
          :class="testResult.ok ? 'integration-service-card__result--ok' : testResult.message === 'Not configured' ? 'integration-service-card__result--neutral' : 'integration-service-card__result--fail'"
          role="status"
          :data-testid="`admin-integration-result-${integrationId}`"
        >
          <div class="text-caption">{{ resultLine }}</div>
        </q-card-section>
      </div>
    </q-slide-transition>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ConfigFieldGrid from '@/components/admin/ConfigFieldGrid.vue'
import type { ConfigCatalogItem, IntegrationStatus, IntegrationTestResult } from '@/modules/workschd/api/api-system-config'

const props = defineProps<{
  integrationId: string
  title: string
  items: ConfigCatalogItem[]
  values: Record<string, string>
  secrets: Record<string, string>
  secretConfigured: Record<string, boolean>
  status: IntegrationStatus
  loading: boolean
  testResult: IntegrationTestResult | null
}>()

defineEmits<{
  test: []
  notify: []
  update: [key: string, value: string]
  secret: [key: string, value: string]
}>()

const { t } = useI18n()

const resultLine = computed(() => {
  if (!props.testResult) return ''
  const mode =
    props.testResult.mode === 'local'
      ? ` (${t('integrationsAdmin.testLocal')})`
      : props.testResult.mode === 'live'
        ? ` (${t('integrationsAdmin.testLive')})`
        : ''
  const time = props.testResult.testedAt ? ` · ${props.testResult.testedAt}` : ''
  if (props.testResult.message === 'Not configured') return `${t('systemConfig.notConfigured')}${time}`
  return `${props.testResult.ok ? '✓' : '✗'} ${props.testResult.message}${mode}${time}`
})
</script>