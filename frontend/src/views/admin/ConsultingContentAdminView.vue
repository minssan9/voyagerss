<template>
  <q-page padding>
    <div class="row items-center justify-between q-mb-lg">
      <div>
        <h4 class="q-my-none">{{ t('contentAdmin.title') }}</h4>
        <p class="text-grey-7 q-mb-none">{{ t('contentAdmin.subtitle') }}</p>
      </div>
      <q-btn flat icon="open_in_new" :label="t('contentAdmin.preview')" href="/" target="_blank" />
    </div>

    <q-tabs v-model="lang" align="left" class="q-mb-md" @update:model-value="load">
      <q-tab v-for="l in LOCALES" :key="l" :name="l" :label="l.toUpperCase()" />
    </q-tabs>

    <q-card>
      <q-card-section class="row items-center q-gutter-sm">
        <q-badge :color="fromDb ? 'primary' : 'grey-7'" :label="fromDb ? t('contentAdmin.sourceDb') : t('contentAdmin.sourceDefault')" />
        <span v-if="meta?.updatedAt" class="text-caption text-grey-7">
          {{ t('contentAdmin.updated', { date: new Date(meta.updatedAt).toLocaleString(locale), by: meta.updatedBy ?? '-' }) }}
        </span>
      </q-card-section>
      <q-card-section>
        <q-input
          v-model="text"
          type="textarea"
          outlined
          :rows="28"
          input-class="admin-json-editor"
          :error="!!parseError"
          :error-message="parseError"
          :loading="loading"
          data-test="content-editor"
          @update:model-value="validate"
        />
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat color="negative" :label="t('contentAdmin.reset')" :disable="!fromDb" @click="confirmReset" />
        <q-btn flat :label="t('contentAdmin.format')" :disable="!!parseError" @click="format" />
        <q-btn color="primary" :label="t('contentAdmin.save')" :disable="!!parseError" :loading="saving" data-test="content-save" @click="save" />
      </q-card-actions>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { fetchContentMeta, resetContent, saveContent, type ConsultingContentMeta } from '@/api/consulting/consulting-content-api'
import { applyConsultingContent } from '@/locales/i18n'

const LOCALES = ['ko', 'en', 'ja'] as const
// 번들 기본 문구 — DB 값이 없을 때 편집 시작점
const bundled = import.meta.glob('@/locales/*/consulting.json', { eager: true, import: 'default' }) as Record<string, { consulting: Record<string, unknown> }>
const defaultsOf = (l: string) => Object.entries(bundled).find(([p]) => p.includes(`/${l}/`))?.[1]?.consulting ?? {}

const { t, locale } = useI18n()
const $q = useQuasar()
const lang = ref<string>(LOCALES.includes(locale.value as any) ? locale.value : 'ko')
const meta = ref<ConsultingContentMeta | null>(null)
const text = ref('')
const parseError = ref('')
const loading = ref(false)
const saving = ref(false)
const fromDb = computed(() => !!meta.value?.content)

function validate() {
  try {
    const v = JSON.parse(text.value)
    parseError.value = v && typeof v === 'object' && !Array.isArray(v) ? '' : t('contentAdmin.notObject')
  } catch (e: any) {
    parseError.value = e.message
  }
}

const format = () => { text.value = JSON.stringify(JSON.parse(text.value), null, 2) }

async function load() {
  loading.value = true
  try {
    meta.value = await fetchContentMeta(lang.value)
    text.value = JSON.stringify(meta.value.content ?? defaultsOf(lang.value), null, 2)
    parseError.value = ''
  } catch {
    $q.notify({ type: 'negative', message: t('billing.loadError') })
  } finally {
    loading.value = false
  }
}

async function save() {
  saving.value = true
  try {
    const content = JSON.parse(text.value)
    meta.value = await saveContent(lang.value, content)
    applyConsultingContent(lang.value, content)
    $q.notify({ type: 'positive', message: t('contentAdmin.saved') })
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e?.response?.data?.message || t('billing.actionError') })
  } finally {
    saving.value = false
  }
}

function confirmReset() {
  $q.dialog({ title: t('contentAdmin.reset'), message: t('contentAdmin.resetConfirm'), cancel: true }).onOk(async () => {
    await resetContent(lang.value)
    applyConsultingContent(lang.value, null)
    $q.notify({ type: 'positive', message: t('contentAdmin.resetDone') })
    await load()
  })
}

onMounted(load)
</script>
