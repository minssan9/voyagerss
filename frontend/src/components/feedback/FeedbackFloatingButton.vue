<template>
  <component :is="inline ? 'div' : QPageSticky" v-bind="inline ? {} : { position: 'bottom-right', offset: [18, 18] }">
    <q-btn
      :fab="!inline"
      :flat="inline"
      :round="inline"
      :dense="inline"
      icon="feedback"
      :color="inline ? undefined : 'primary'"
      :class="{ 'feedback-floating-btn': !inline }"
      :aria-label="t('feedback.title')"
      @click="dialogOpen = true"
    >
      <q-tooltip v-if="!inline" anchor="center left" self="center right">{{ t('feedback.title') }}</q-tooltip>
    </q-btn>
    <FeedbackRequestDialog v-model="dialogOpen" />
  </component>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { QPageSticky } from 'quasar'
import FeedbackRequestDialog from './FeedbackRequestDialog.vue'

defineProps<{ inline?: boolean }>()

const { t } = useI18n()
const dialogOpen = ref(false)
</script>

<style scoped>
.feedback-floating-btn {
  z-index: 2000;
}
</style>
