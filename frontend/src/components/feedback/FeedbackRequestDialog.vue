<template>
  <q-dialog v-model="isOpen" :maximized="$q.screen.lt.sm" persistent>
    <q-card class="dialog-card small">
      <q-card-section class="dialog-title">
        <div class="text-h6">{{ t('feedback.title') }}</div>
        <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
      </q-card-section>

      <q-card-section class="dialog-content">
        <q-form id="feedback-request-form" class="dialog-form" @submit.prevent="submit">
          <div class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="category" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('feedback.form.sectionType') }}</span>
            </div>
            <div class="dialog-section__body">
              <q-btn-toggle
                v-model="form.type"
                spread
                unelevated
                no-caps
                toggle-color="primary"
                color="grey-2"
                text-color="grey-8"
                :options="typeOptions"
              />
            </div>
          </div>

          <div class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="edit_note" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('feedback.form.sectionDetails') }}</span>
            </div>
            <div class="dialog-section__body">
              <q-input
                v-model="form.title"
                :label="t('feedback.columns.title')"
                outlined
                dense
                :rules="[val => !!val || t('feedback.form.titleRequired')]"
              />
              <q-input
                v-model="form.content"
                :label="t('feedback.columns.content')"
                type="textarea"
                outlined
                autogrow
                :rules="[val => (val && val.length >= 10) || t('feedback.form.contentMinLength')]"
              />
            </div>
          </div>

          <div class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="attach_file" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('feedback.form.sectionAttachment') }}</span>
            </div>
            <div class="dialog-section__body">
              <q-file
                v-model="form.file"
                :label="t('feedback.form.attachmentOptional')"
                outlined
                dense
                clearable
                accept="image/*,.pdf,.zip"
                :rules="[val => !val || val.size <= 5242880 || t('feedback.form.fileSizeLimit')]"
              >
                <template v-slot:prepend>
                  <q-icon name="attach_file" />
                </template>
              </q-file>
              <q-input v-model="form.pageUrl" :label="t('feedback.columns.pageUrl')" outlined dense readonly />
            </div>
          </div>
        </q-form>
      </q-card-section>

      <q-card-actions class="dialog-actions">
        <q-btn flat no-caps :label="t('common.cancel')" color="grey-7" v-close-popup />
        <q-btn
          unelevated
          no-caps
          :label="t('common.submit')"
          color="primary"
          type="submit"
          form="feedback-request-form"
          :loading="loading"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useRoute } from 'vue-router'
import { useFeedback, type FeedbackType } from '@/composables/useFeedback'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits(['update:modelValue', 'submitted'])

const { t } = useI18n()
const $q = useQuasar()
const route = useRoute()
const { loading, createFeedback } = useFeedback()

const isOpen = ref(props.modelValue)
watch(() => props.modelValue, v => (isOpen.value = v))
watch(isOpen, v => {
  emit('update:modelValue', v)
  if (v) fillFromCurrentPage()
})

const typeOptions = computed(() => [
  { label: t('feedback.type.bug'), value: 'BUG' },
  { label: t('feedback.type.improvement'), value: 'IMPROVEMENT' },
])

const form = reactive<{ type: FeedbackType; title: string; content: string; file: File | null; pageUrl: string }>({
  type: 'IMPROVEMENT',
  title: '',
  content: '',
  file: null,
  pageUrl: '',
})

function fillFromCurrentPage() {
  form.pageUrl = window.location.href
}

function resetForm() {
  form.type = 'IMPROVEMENT'
  form.title = ''
  form.content = ''
  form.file = null
  fillFromCurrentPage()
}

async function submit() {
  try {
    await createFeedback({
      type: form.type,
      title: form.title,
      content: form.content,
      pageUrl: form.pageUrl,
      file: form.file,
    })
    $q.notify({ type: 'positive', message: t('feedback.submitSuccess') })
    emit('submitted')
    resetForm()
    isOpen.value = false
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e?.message ?? t('feedback.submitFailed') })
  }
}

watch(() => route.fullPath, () => {
  if (isOpen.value) fillFromCurrentPage()
})
</script>

<style scoped>
.feedback-dialog-card {
  width: 480px;
  max-width: 92vw;
}
</style>
