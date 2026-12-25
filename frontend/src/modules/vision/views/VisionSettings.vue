<template>
  <div class="page-vision" data-testid="vision-settings">
    <header class="page-vision__header">
      <h1 class="page-vision__title">{{ t('vision.settings.title') }}</h1>
      <p class="page-vision__lead">{{ t('vision.settings.lead') }}</p>
    </header>
    <div class="admin-config-grid">
      <q-input v-model="camBaseUrl" outlined dense stack-label :label="t('vision.home.camTitle')" />
      <q-input v-model="judgeBaseUrl" outlined dense stack-label :label="t('vision.home.judgeTitle')" />
    </div>
    <div class="page-vision__actions">
      <q-btn color="primary" unelevated no-caps dense :label="t('vision.settings.save')" :loading="isSaving" data-testid="vision-settings-save" @click="save" />
    </div>
    <q-banner v-if="saveMessage" rounded :class="saveOk ? 'bg-green-1 text-green-10' : 'bg-red-1 text-red-10'">{{ saveMessage }}</q-banner>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { getVisionConfig, saveVisionConfig } from '@/modules/vision/api/api-vision'

const { t } = useI18n()
const camBaseUrl = ref('')
const judgeBaseUrl = ref('')
const isSaving = ref(false)
const saveMessage = ref('')
const saveOk = ref(false)

async function load() {
  const config = await getVisionConfig()
  if (config.result === 'SUCCESS' && config.data) {
    camBaseUrl.value = config.data.camBaseUrl
    judgeBaseUrl.value = config.data.judgeBaseUrl
  } else {
    saveOk.value = false
    saveMessage.value = config.message
  }
}

async function save() {
  isSaving.value = true
  saveMessage.value = ''
  const saved = await saveVisionConfig({ camBaseUrl: camBaseUrl.value, judgeBaseUrl: judgeBaseUrl.value })
  isSaving.value = false
  saveOk.value = saved.result === 'SUCCESS' && Boolean(saved.data)
  saveMessage.value = saveOk.value ? t('vision.settings.saved') : saved.message
  if (saved.data) {
    camBaseUrl.value = saved.data.camBaseUrl
    judgeBaseUrl.value = saved.data.judgeBaseUrl
  }
}

onMounted(() => {
  void load()
})
</script>
