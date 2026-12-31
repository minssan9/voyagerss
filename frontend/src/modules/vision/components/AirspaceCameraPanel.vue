<template>
  <div class="airspace-camera">
    <img
      v-if="live"
      :src="src || undefined"
      class="airspace-camera__img"
      :alt="t('airspace.camera.alt')"
      data-test="airspace-camera"
    />
    <div v-else class="airspace-camera__empty" data-test="airspace-camera-empty">
      <q-icon name="videocam_off" size="32px" />
      <span>{{ t('airspace.camera.offline') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { openAirspaceCamera } from '@/modules/vision/api/api-airspace'
import { useCamStream } from '@/modules/vision/composables/useCamStream'

const props = defineProps<{ live: boolean }>()
const { t } = useI18n()
let denied = false
let run = 0
let timer: ReturnType<typeof setTimeout> | undefined

const { src, start, stop } = useCamStream(async (signal) => {
  const opened = await openAirspaceCamera(signal)
  denied = opened.denied
  return opened.stream
})

async function play(id: number) {
  await start()
  // A newer run or unmount owns the stream now; retrying here would abort it.
  if (id === run && !denied) timer = setTimeout(() => play(id), 2000)
}

function halt() {
  run++
  clearTimeout(timer)
}

// The MJPEG connection ends when the edge drops; reopen it when frames return.
watch(() => props.live, (live) => {
  halt()
  if (live) void play(run)
  else stop()
}, { immediate: true })

onBeforeUnmount(halt)
</script>
