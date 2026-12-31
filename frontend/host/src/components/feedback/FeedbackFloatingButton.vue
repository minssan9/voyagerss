<template>
  <div
    v-if="props.inline"
    class="feedback-floating-btn-host"
  >
    <q-btn
      flat
      round
      dense
      icon="feedback"
      :aria-label="t('feedback.title')"
      @click="dialogOpen = true"
    />
    <FeedbackRequestDialog v-model="dialogOpen" />
  </div>
  <div
    v-else
    ref="hostRef"
    class="feedback-floating-btn-host feedback-floating-btn-host--floating"
    :style="hostStyle"
    @pointerdown="onHostPointerDown"
    @pointermove="onHostPointerMove"
    @pointerup="onHostPointerUp"
    @pointercancel="onHostPointerUp"
  >
    <q-btn
      fab
      icon="feedback"
      color="primary"
      class="feedback-floating-btn"
      :aria-label="t('feedback.title')"
      @click="onFabClick"
      @keyup.enter="dialogOpen = true"
    >
      <q-tooltip anchor="center left" self="center right">{{ t('feedback.title') }}</q-tooltip>
    </q-btn>
    <FeedbackRequestDialog v-model="dialogOpen" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FeedbackRequestDialog from './FeedbackRequestDialog.vue'
import { useViewportDraggable } from '@/composables/useViewportDraggable'

const props = defineProps<{ inline?: boolean }>()

const { t } = useI18n()
const dialogOpen = ref(false)
const hostRef = ref<HTMLElement | null>(null)
const enabled = ref(true)
const FAB_SIZE = 56

const drag = useViewportDraggable({
  storageKey: 'voyagerss-feedback-fab-pos',
  getSize: () => ({ width: FAB_SIZE, height: FAB_SIZE }),
  enabled,
})

const hostStyle = computed(() => {
  if (!drag.position.value) return undefined
  return {
    left: `${drag.position.value.x}px`,
    top: `${drag.position.value.y}px`,
  }
})

function onHostPointerDown(event: PointerEvent) {
  drag.resetMoved()
  drag.onPointerDown(event)
}

function onHostPointerMove(event: PointerEvent) {
  drag.onPointerMove(event)
}

function onHostPointerUp(event: PointerEvent) {
  drag.finishPointer(event)
}

function onFabClick() {
  if (drag.moved()) return
  dialogOpen.value = true
}
</script>