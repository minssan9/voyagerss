<template>
  <div class="page-vision">
    <header class="page-vision__header">
      <h1 class="page-vision__title">{{ t('vision.home.title') }}</h1>
      <p class="page-vision__lead">{{ t('vision.home.lead') }}</p>
    </header>

    <div class="row q-col-gutter-md">
      <div class="col-12 col-md-6">
        <q-card flat bordered class="page-vision__card">
          <q-card-section>
            <div class="page-vision__card-title">{{ t('vision.home.camTitle') }}</div>
            <div class="text-caption">{{ camBaseUrl }}</div>
            <q-banner v-if="camMessage" class="q-mt-sm" rounded :class="camOk ? 'bg-green-1 text-green-10' : 'bg-red-1 text-red-10'">
              {{ camMessage }}
            </q-banner>
          </q-card-section>
        </q-card>
      </div>
      <div class="col-12 col-md-6">
        <q-card flat bordered class="page-vision__card">
          <q-card-section>
            <div class="page-vision__card-title">{{ t('vision.home.judgeTitle') }}</div>
            <div class="text-caption">{{ judgeBaseUrl }}</div>
            <q-banner v-if="judgeMessage" class="q-mt-sm" rounded :class="judgeOk ? 'bg-green-1 text-green-10' : 'bg-red-1 text-red-10'">
              {{ judgeMessage }}
            </q-banner>
          </q-card-section>
        </q-card>
      </div>
    </div>

    <div class="page-vision__actions">
      <q-btn outline no-caps :label="t('vision.settings.title')" @click="router.push('/vision/settings')" />
      <q-btn color="primary" unelevated no-caps :label="t('vision.home.checkAgain')" :loading="isSaving" @click="checkAgain" />
      <q-btn outline no-caps :label="t('vision.home.camTest')" @click="router.push('/vision/cam')" />
      <q-btn outline no-caps :label="t('vision.home.judgeTest')" @click="router.push('/vision/judge')" />
      <q-btn outline no-caps :label="t('vision.home.liveTest')" @click="router.push('/vision/live')" />
      <q-btn outline no-caps icon="view_in_ar" :label="t('routes.visionScan')" @click="router.push('/vision/scan')" />
      <q-btn outline no-caps icon="radar" :label="t('routes.visionAirspace')" @click="router.push('/vision/airspace')" />
    </div>
    <q-banner v-if="saveMessage" rounded class="bg-red-1 text-red-10">{{ saveMessage }}</q-banner>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { getCamStatus, getJudgeHealth, getVisionConfig } from '@/modules/vision/api/api-vision'

const router = useRouter()
const { t } = useI18n()
const camBaseUrl = ref('http://127.0.0.1:8080')
const judgeBaseUrl = ref('http://127.0.0.1:8000')
const camMessage = ref('')
const judgeMessage = ref('')
const camOk = ref(false)
const judgeOk = ref(false)
const saveMessage = ref('')
const isSaving = ref(false)

async function loadConfig() {
  const config = await getVisionConfig()
  if (config.result === 'SUCCESS' && config.data) {
    camBaseUrl.value = config.data.camBaseUrl
    judgeBaseUrl.value = config.data.judgeBaseUrl
    saveMessage.value = ''
  } else {
    saveMessage.value = config.message
  }
}

async function checkCam() {
  const status = await getCamStatus()
  camOk.value = status.result === 'SUCCESS'
  if (status.result === 'SUCCESS') {
    const fps = status.data && typeof status.data.fps === 'number' ? status.data.fps : null
    camMessage.value = fps === null
      ? t('vision.home.connected')
      : t('vision.home.connectedWithFps', { fps })
  } else {
    camMessage.value = status.message
  }
}

async function checkJudge() {
  const health = await getJudgeHealth()
  judgeOk.value = health.result === 'SUCCESS'
  if (health.result === 'SUCCESS' && health.data) {
    judgeMessage.value = t('vision.home.connectedWithDevice', {
      device: health.data.device,
      model: health.data.model_name,
    })
  } else {
    judgeMessage.value = health.message
  }
}

async function checkAgain() {
  isSaving.value = true
  saveMessage.value = ''
  await loadConfig()
  await Promise.all([checkCam(), checkJudge()])
  isSaving.value = false
}

onMounted(async () => {
  await loadConfig()
  await Promise.all([checkCam(), checkJudge()])
})
</script>
