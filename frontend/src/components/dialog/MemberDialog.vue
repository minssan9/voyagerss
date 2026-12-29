<template>
  <q-dialog v-model="isOpen" :maximized="$q.screen.lt.sm" persistent>
    <q-card class="dialog-card small">
      <q-card-section class="dialog-title">
        <div class="text-h6">{{ t('team.member.info') }}</div>
        <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup @click="closeDialog" />
      </q-card-section>
      <q-card-section class="dialog-content">
        <MemberCard :member="member" />
        <slot />
      </q-card-section>
      <q-card-actions class="dialog-actions">
        <q-btn flat no-caps :label="t('common.close')" color="primary" v-close-popup @click="closeDialog" />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import MemberCard from '../card/MemberCard.vue'

const props = defineProps<{
  modelValue: boolean
  member: {
    id: number
    name: string
    email: string
    role: string
    team: string
    joinedAt: string
    status: string
    avatarUrl?: string
  }
}>()

const emit = defineEmits(['update:modelValue'])
const $q = useQuasar()
const { t } = useI18n()

const isOpen = ref(props.modelValue)
watch(() => props.modelValue, (v) => (isOpen.value = v))
watch(isOpen, (v) => emit('update:modelValue', v))

function closeDialog() {
  isOpen.value = false
}
</script>
