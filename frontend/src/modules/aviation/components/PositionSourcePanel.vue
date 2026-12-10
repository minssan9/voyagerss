<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const source = defineModel<'geo' | 'tracker'>('source', { required: true })
const callsign = defineModel<string>('callsign', { default: '' })

const { t } = useI18n()
</script>

<template>
  <div class="faa-overlay-panel">
    <div class="faa-overlay-panel__title">{{ t('aviation.charts.overlay.positionTitle') }}</div>
    <q-btn-toggle
      v-model="source"
      no-caps
      unelevated
      toggle-color="primary"
      class="faa-overlay-panel__toggle"
      :options="[
        { label: t('aviation.charts.overlay.sourceGeo'), value: 'geo' },
        { label: t('aviation.charts.overlay.sourceTracker'), value: 'tracker' },
      ]"
    />
    <q-input
      v-if="source === 'tracker'"
      v-model="callsign"
      dense
      outlined
      class="faa-overlay-panel__field"
      :label="t('aviation.charts.overlay.callsign')"
      autocomplete="off"
    />
  </div>
</template>