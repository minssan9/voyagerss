<template>
  <div class="page-vision page-scan">
    <header class="page-vision__header">
      <h1 class="page-vision__title">{{ t('vision.scan.title') }}</h1>
      <p class="page-vision__lead">{{ t('vision.scan.lead') }}</p>
    </header>

    <q-card flat bordered class="page-vision__card">
      <q-card-section class="page-scan__guide">
        <div class="page-vision__card-title">{{ t('vision.scan.guideTitle') }}</div>
        <ol class="page-scan__steps">
          <li>{{ t('vision.scan.step1') }}</li>
          <li>{{ t('vision.scan.step2') }}</li>
          <li>{{ t('vision.scan.step3') }}</li>
          <li>{{ t('vision.scan.step4') }}</li>
        </ol>
      </q-card-section>
      <q-card-section class="page-scan__upload">
        <q-file
          v-model="photos"
          data-testid="scan-photos"
          outlined
          multiple
          append
          counter
          accept=".heic,.heif,image/heic,image/heif"
          :label="t('vision.scan.pick')"
          :max-files="MAX_PHOTOS"
          @rejected="message = t('vision.scan.tooMany', { max: MAX_PHOTOS })"
        >
          <template #prepend><q-icon name="photo_library" /></template>
        </q-file>
        <q-linear-progress v-if="uploading" :value="uploadProgress" class="q-mt-sm" />
        <div class="page-vision__actions q-mt-sm">
          <q-btn
            color="primary"
            unelevated
            no-caps
            icon="view_in_ar"
            data-testid="scan-submit"
            :label="t('vision.scan.submit', { count: photos.length })"
            :loading="uploading"
            :disable="photos.length < MIN_PHOTOS"
            @click="submit"
          />
        </div>
        <q-banner v-if="message" rounded class="q-mt-sm bg-red-1 text-red-10">{{ message }}</q-banner>
      </q-card-section>
    </q-card>

    <q-card flat bordered class="page-vision__card">
      <q-card-section>
        <div class="page-vision__card-title">{{ t('vision.scan.listTitle') }}</div>
        <p v-if="!scans.length" class="page-vision__meta">{{ t('vision.scan.empty') }}</p>
        <q-list separator>
          <q-item v-for="scan in scans" :key="scan.id" class="page-scan__item" data-testid="scan-item">
            <q-item-section>
              <q-item-label>{{ formatDate(scan.createdAt) }} · {{ t('vision.scan.photos', { count: scan.photos }) }}</q-item-label>
              <q-item-label caption>
                {{ t(`vision.scan.state.${scan.state}`) }}<span v-if="scan.state === 'processing'"> · {{ Math.round((scan.progress ?? 0) * 100) }}%</span>
              </q-item-label>
              <q-item-label v-if="scan.error" caption class="text-negative">{{ scan.error }}</q-item-label>
              <q-linear-progress v-if="scan.state === 'processing'" :value="scan.progress ?? 0" class="q-mt-xs" />
            </q-item-section>
            <q-item-section v-if="scan.state === 'done'" side class="page-scan__downloads">
              <q-btn flat dense no-caps icon="view_in_ar" :label="t('vision.scan.ar')" :href="scanFileUrl(scan.id, 'model.usdz')" />
              <q-btn flat dense no-caps icon="download" :label="t('vision.scan.obj')" :href="scanFileUrl(scan.id, 'model.zip')" />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card-section>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { createScan, listScans, scanFileUrl, type Scan } from '@/modules/vision/api/api-vision'

const MIN_PHOTOS = 10
const MAX_PHOTOS = 300

const { t } = useI18n()
const photos = ref<File[]>([])
const scans = ref<Scan[]>([])
const uploading = ref(false)
const uploadProgress = ref(0)
const message = ref('')
let timer: ReturnType<typeof setInterval> | undefined

const isHeic = (f: File) => /\.hei[cf]$/i.test(f.name) || /image\/hei[cf]/.test(f.type)
const formatDate = (iso: string) => new Date(iso).toLocaleString()

async function refresh() {
  const res = await listScans()
  if (res.result === 'SUCCESS' && res.data) scans.value = res.data
  if (res.denied) clearInterval(timer)
}

async function submit() {
  message.value = ''
  // iOS converts to JPEG when the picker is set to "Most Compatible"; the server checks the bytes too.
  if (!photos.value.every(isHeic)) {
    message.value = t('vision.scan.heicOnly')
    return
  }
  uploading.value = true
  uploadProgress.value = 0
  const res = await createScan(photos.value, (p) => { uploadProgress.value = p })
  uploading.value = false
  if (res.result !== 'SUCCESS') {
    message.value = res.message
    return
  }
  photos.value = []
  await refresh()
}

onMounted(() => {
  void refresh()
  timer = setInterval(() => {
    if (scans.value.some((s) => s.state === 'queued' || s.state === 'processing')) void refresh()
  }, 5000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>
