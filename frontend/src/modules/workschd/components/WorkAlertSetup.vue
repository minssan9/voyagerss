<template>
  <q-card v-if="visible" flat bordered class="work-alert-setup">
    <q-card-section>
      <div class="work-alert-setup__title">{{ t('workAlert.title') }}</div>
      <p v-if="pushState === 'blocked'" class="work-alert-setup__hint">{{ t('workAlert.pushBlocked') }}</p>
      <p v-else-if="pushState === 'unsupported-iphone'" class="work-alert-setup__hint">
        {{ t('workAlert.iphoneStandalone') }}
      </p>
      <p v-else-if="pushState === 'unsupported'" class="work-alert-setup__hint">{{ t('workAlert.unsupported') }}</p>
      <p v-else-if="pushState === 'server'" class="work-alert-setup__hint">{{ t('workAlert.notReady') }}</p>
    </q-card-section>
    <q-card-section class="q-pt-none work-alert-setup__buttons">
      <q-btn
        v-if="pushState !== 'on'"
        class="work-alert-setup__btn"
        color="primary"
        unelevated
        no-caps
        :label="t('workAlert.enablePush')"
        :disable="pushState !== 'off' && pushState !== 'blocked'"
        :loading="pushLoading"
        @click="enablePush"
      />
      <q-btn
        v-if="!telegramLinked"
        class="work-alert-setup__btn"
        color="secondary"
        outline
        no-caps
        :label="t('workAlert.connectTelegram')"
        :loading="telegramLoading"
        @click="connectWorkschdTelegram"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import {
  getPushPublicKey,
  listNotifyChannels,
  startTelegramLink,
  subscribePush,
} from '@/api/account/api-notify-channel'

const { t } = useI18n()
const $q = useQuasar()

const pushState = ref<'on' | 'off' | 'blocked' | 'unsupported' | 'unsupported-iphone' | 'server'>('off')
const publicKey = ref<string | null>(null)
const telegramLinked = ref(false)
const pushLoading = ref(false)
const telegramLoading = ref(false)
let pollTimer: number | undefined

const visible = computed(() => pushState.value !== 'on' || !telegramLinked.value)

function isIosNonStandalone() {
  const ua = navigator.userAgent || ''
  const isIos = /iPad|iPhone|iPod/.test(ua)
  const standalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
    || window.matchMedia('(display-mode: standalone)').matches
  return isIos && !standalone
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  const output = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i)
  return output
}

async function refreshChannels() {
  try {
    const channels = await listNotifyChannels()
    telegramLinked.value = channels.some((c) => c.channel === 'WORKSCHD' && c.linked && c.enabled)
  } catch {
    telegramLinked.value = false
  }
}

async function detectPushState() {
  if (isIosNonStandalone()) {
    pushState.value = 'unsupported-iphone'
    return
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    pushState.value = 'unsupported'
    return
  }
  try {
    const res = await getPushPublicKey()
    publicKey.value = res.publicKey
    if (!res.publicKey) {
      pushState.value = 'server'
      return
    }
  } catch {
    pushState.value = 'server'
    return
  }
  if (Notification.permission === 'denied') {
    pushState.value = 'blocked'
    return
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    // Re-register on load so the browser follows whoever is signed in now.
    if (sub) await subscribePush(sub.toJSON())
    pushState.value = sub ? 'on' : 'off'
  } catch {
    pushState.value = 'off'
  }
}

async function enablePush() {
  if (pushLoading.value) return
  pushLoading.value = true
  try {
    if (isIosNonStandalone()) {
      pushState.value = 'unsupported-iphone'
      return
    }
    if (!publicKey.value) {
      pushState.value = 'server'
      return
    }
    const permission = await Notification.requestPermission()
    if (permission === 'denied') {
      pushState.value = 'blocked'
      return
    }
    if (permission !== 'granted') return
    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey.value),
    })
    await subscribePush(sub.toJSON())
    pushState.value = 'on'
    $q.notify({ type: 'positive', message: t('workAlert.pushOn') })
  } catch {
    $q.notify({ type: 'negative', message: t('workAlert.pushFailed') })
  } finally {
    pushLoading.value = false
  }
}

function connectWorkschdTelegram() {
  if (telegramLoading.value) return
  const popup = window.open('about:blank', '_blank')
  telegramLoading.value = true
  startTelegramLink('WORKSCHD')
    .then((link) => {
      if (popup) popup.location.href = link.url
      else window.open(link.url, '_blank', 'noopener')
      const started = Date.now()
      if (pollTimer) window.clearInterval(pollTimer)
      pollTimer = window.setInterval(async () => {
        await refreshChannels()
        if (telegramLinked.value || Date.now() - started > 120000) {
          if (pollTimer) window.clearInterval(pollTimer)
          pollTimer = undefined
          telegramLoading.value = false
        }
      }, 3000)
    })
    .catch(() => {
      popup?.close()
      telegramLoading.value = false
      $q.notify({ type: 'negative', message: t('workAlert.telegramFailed') })
    })
}

onMounted(async () => {
  await Promise.all([detectPushState(), refreshChannels()])
})

onBeforeUnmount(() => {
  if (pollTimer) window.clearInterval(pollTimer)
})
</script>
