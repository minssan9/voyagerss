<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FlightPhase } from '../utils/flight-phase'

const enabled = defineModel<boolean>('enabled', { default: false })
const recordAudio = defineModel<boolean>('recordAudio', { default: false })
const speechToText = defineModel<boolean>('speechToText', { default: false })

const props = defineProps<{
  phase: FlightPhase
}>()

const { t, te } = useI18n()

const phaseLabel = computed(() => {
  const key = `aviation.charts.overlay.phases.${props.phase}`
  return te(key) ? t(key) : props.phase
})

function onMasterToggle(v: boolean) {
  enabled.value = v
  if (!v) {
    recordAudio.value = false
    speechToText.value = false
  }
}
</script>

<template>
  <div class="faa-overlay-panel">
    <div class="faa-overlay-panel__row">
      <div class="faa-overlay-panel__title">{{ t('aviation.charts.overlay.radioTitle') }}</div>
      <q-toggle :model-value="enabled" color="primary" @update:model-value="onMasterToggle" />
    </div>
    <template v-if="enabled">
      <q-checkbox v-model="recordAudio" dense :label="t('aviation.charts.overlay.radioRecord')" />
      <q-checkbox v-model="speechToText" dense :label="t('aviation.charts.overlay.radioStt')" />
      <div v-if="phase !== 'unknown'" class="faa-overlay-panel__hint">
        {{ t('aviation.charts.overlay.detectedPhase', { phase: phaseLabel }) }}
      </div>
    </template>
  </div>
</template>