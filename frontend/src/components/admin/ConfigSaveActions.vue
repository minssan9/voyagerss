<template>
  <div class="admin-config-card__actions">
    <slot />
    <span v-if="dirty" class="text-caption admin-config-card__unsaved">{{ t('integrationsAdmin.unsaved') }}</span>
    <q-btn
      v-if="dirty"
      flat
      no-caps
      dense
      class="q-px-sm"
      :label="t('integrationsAdmin.discard')"
      :disable="saving"
      @click="$emit('discard')"
    />
    <q-btn
      unelevated
      no-caps
      dense
      color="primary"
      class="admin-config-card__save q-px-sm"
      :label="label || t('systemConfig.saveAll')"
      :loading="saving"
      :disable="!dirty"
      :data-testid="testId"
      @click="$emit('save')"
    />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  dirty: boolean
  saving: boolean
  testId?: string
  label?: string
}>()

defineEmits<{
  save: []
  discard: []
}>()

const { t } = useI18n()
</script>
