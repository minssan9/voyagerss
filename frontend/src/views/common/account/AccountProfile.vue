<template>
  <q-page padding class="q-px-sm q-px-md-lg page-account-profile">
    <div class="row q-col-gutter-md justify-center">
      <div class="col-12 col-sm-10 col-md-8">
        <q-card class="q-mb-md">
          <q-card-section class="bg-primary text-white q-py-sm">
            <div class="text-subtitle1">{{ t('profile.title') }}</div>
          </q-card-section>

          <q-card-section>
            <div class="row q-col-gutter-sm">
              <div class="col-12">
                <q-input
                  v-model="profileForm.username"
                  :label="t('profile.label.username')"
                  dense
                  outlined
                >
                  <template #prepend>
                    <q-icon size="sm" name="person" />
                  </template>
                </q-input>
              </div>
              <div class="col-12">
                <q-input
                  v-model="profileForm.email"
                  :label="t('profile.label.email')"
                  dense
                  outlined
                  readonly
                >
                  <template #prepend>
                    <q-icon size="sm" name="email" />
                  </template>
                </q-input>
              </div>
              <div class="col-12">
                <q-input
                  v-model="profileForm.phone"
                  :label="t('profile.label.phone')"
                  dense
                  outlined
                >
                  <template #prepend>
                    <q-icon size="sm" name="phone" />
                  </template>
                </q-input>
              </div>
            </div>
            <div class="row justify-end q-mt-sm">
              <q-btn
                :label="t('profile.button.update')"
                color="primary"
                :loading="isUpdating"
                size="sm"
                @click="handleProfileUpdate"
              />
            </div>
          </q-card-section>
        </q-card>

        <q-card>
          <q-card-section class="bg-primary text-white q-py-sm">
            <div class="text-subtitle1">{{ t('profile.channels.title') }}</div>
          </q-card-section>
          <q-card-section>
            <p class="page-account-profile__hint">{{ t('profile.channels.hint') }}</p>

            <div class="page-account-profile__channel" data-testid="notify-channel-email">
              <div class="row items-center justify-between">
                <div class="text-subtitle2">{{ t('profile.channels.email') }}</div>
                <q-toggle
                  :model-value="channelState.EMAIL.enabled"
                  color="primary"
                  @update:model-value="(v) => saveEnabled('EMAIL', v)"
                />
              </div>
              <q-input
                v-model="emailTarget"
                dense
                outlined
                stack-label
                :label="t('profile.channels.emailTarget')"
              />
              <div class="row items-center q-gutter-sm q-mt-sm">
                <q-btn size="sm" outline :label="t('profile.channels.save')" @click="saveEmail" />
                <q-btn size="sm" color="primary" :label="t('profile.channels.test')" @click="testChannel('EMAIL')" />
                <q-badge v-if="channelState.EMAIL.verified" color="positive">{{ t('profile.channels.verified') }}</q-badge>
              </div>
            </div>

            <div class="page-account-profile__channel" data-testid="notify-channel-slack">
              <div class="row items-center justify-between">
                <div class="text-subtitle2">{{ t('profile.channels.slack') }}</div>
                <q-toggle
                  :model-value="channelState.SLACK.enabled"
                  color="primary"
                  @update:model-value="(v) => saveEnabled('SLACK', v)"
                />
              </div>
              <q-input
                v-model="slackTarget"
                dense
                outlined
                stack-label
                :label="t('profile.channels.slackTarget')"
                :hint="channelState.SLACK.targetMasked || t('profile.channels.slackHint')"
              />
              <div class="row items-center q-gutter-sm q-mt-sm">
                <q-btn size="sm" outline :label="t('profile.channels.save')" @click="saveSlack" />
                <q-btn size="sm" color="primary" :label="t('profile.channels.test')" @click="testChannel('SLACK')" />
                <q-btn
                  v-if="channelState.SLACK.linked"
                  size="sm"
                  flat
                  :label="t('profile.channels.unlink')"
                  @click="unlink('SLACK')"
                />
                <q-badge v-if="channelState.SLACK.verified" color="positive">{{ t('profile.channels.verified') }}</q-badge>
              </div>
            </div>

            <div class="page-account-profile__channel" data-testid="notify-channel-telegram">
              <div class="row items-center justify-between">
                <div class="text-subtitle2">{{ t('profile.channels.telegram') }}</div>
                <q-toggle
                  :model-value="channelState.TELEGRAM.enabled"
                  color="primary"
                  :disable="!channelState.TELEGRAM.linked"
                  @update:model-value="(v) => saveEnabled('TELEGRAM', v)"
                />
              </div>
              <p class="page-account-profile__hint">
                {{ channelState.TELEGRAM.linked
                  ? t('profile.channels.telegramLinked', { id: channelState.TELEGRAM.targetMasked })
                  : t('profile.channels.telegramHint') }}
              </p>
              <div class="row items-center q-gutter-sm">
                <q-btn
                  v-if="!channelState.TELEGRAM.linked"
                  size="sm"
                  color="primary"
                  :loading="linkingTelegram"
                  :label="t('profile.channels.telegramConnect')"
                  @click="connectTelegram"
                />
                <q-btn
                  v-else
                  size="sm"
                  color="primary"
                  :label="t('profile.channels.test')"
                  @click="testChannel('TELEGRAM')"
                />
                <q-btn
                  v-if="channelState.TELEGRAM.linked"
                  size="sm"
                  flat
                  :label="t('profile.channels.unlink')"
                  @click="unlink('TELEGRAM')"
                />
                <q-badge v-if="channelState.TELEGRAM.verified" color="positive">{{ t('profile.channels.verified') }}</q-badge>
              </div>
            </div>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useUserStore } from '@/stores/common/store_user'
import apiAccount from '@/api/account/api-account'
import {
  listNotifyChannels,
  saveNotifyChannel,
  startTelegramLink,
  testNotifyChannel,
  unlinkNotifyChannel,
  type NotifyChannelName,
  type NotifyChannelView,
} from '@/api/account/api-notify-channel'

const { t } = useI18n()
const $q = useQuasar()
const userStore = useUserStore()

const profileForm = reactive({ username: '', email: '', phone: '' })
const isUpdating = ref(false)
const emailTarget = ref('')
const slackTarget = ref('')
const linkingTelegram = ref(false)
let pollTimer: number | undefined

const emptyChannel = (channel: NotifyChannelName): NotifyChannelView => ({
  channel,
  enabled: false,
  verified: false,
  linked: false,
  targetMasked: null,
})

const channelState = reactive<Record<NotifyChannelName, NotifyChannelView>>({
  EMAIL: emptyChannel('EMAIL'),
  SLACK: emptyChannel('SLACK'),
  TELEGRAM: emptyChannel('TELEGRAM'),
})

function applyChannels(rows: NotifyChannelView[]) {
  for (const row of rows) {
    channelState[row.channel] = row
  }
  if (!emailTarget.value && channelState.EMAIL.targetMasked) {
    emailTarget.value = channelState.EMAIL.targetMasked
  }
}

async function loadChannels() {
  applyChannels(await listNotifyChannels())
}

onMounted(async () => {
  try {
    const res = await apiAccount.getUser()
    profileForm.username = res.data.username || ''
    profileForm.email = res.data.email || ''
    profileForm.phone = res.data.phone || ''
    userStore.user = { ...userStore.user, ...res.data }
  } catch {
    profileForm.username = userStore.user.username || ''
    profileForm.email = userStore.user.email || ''
    profileForm.phone = userStore.user.phone || ''
  }
  try {
    await loadChannels()
    if (!emailTarget.value) emailTarget.value = profileForm.email
  } catch {
    $q.notify({ type: 'negative', message: t('profile.channels.loadError') })
  }
})

onUnmounted(() => {
  if (pollTimer) window.clearInterval(pollTimer)
})

async function handleProfileUpdate() {
  if (!profileForm.username) {
    $q.notify({ type: 'negative', message: t('profile.validation.usernameRequired') })
    return
  }
  try {
    isUpdating.value = true
    const response = await apiAccount.putUser({
      name: profileForm.username,
      phone: profileForm.phone,
    })
    userStore.user = { ...userStore.user, ...response.data }
    $q.notify({ type: 'positive', message: t('profile.notification.updateSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('profile.notification.updateError') })
  } finally {
    isUpdating.value = false
  }
}

async function saveEnabled(channel: NotifyChannelName, enabled: boolean) {
  try {
    applyChannels(await saveNotifyChannel(channel, { enabled }))
  } catch {
    $q.notify({ type: 'negative', message: t('profile.channels.saveError') })
  }
}

async function saveEmail() {
  try {
    applyChannels(await saveNotifyChannel('EMAIL', { enabled: true, target: emailTarget.value }))
    $q.notify({ type: 'positive', message: t('profile.channels.saved') })
  } catch {
    $q.notify({ type: 'negative', message: t('profile.channels.saveError') })
  }
}

async function saveSlack() {
  try {
    applyChannels(await saveNotifyChannel('SLACK', { enabled: true, target: slackTarget.value }))
    slackTarget.value = ''
    $q.notify({ type: 'positive', message: t('profile.channels.saved') })
  } catch {
    $q.notify({ type: 'negative', message: t('profile.channels.saveError') })
  }
}

async function testChannel(channel: NotifyChannelName) {
  try {
    const result = await testNotifyChannel(channel)
    await loadChannels()
    $q.notify({
      type: result.ok ? 'positive' : 'negative',
      message: result.ok ? t('profile.channels.testOk') : t('profile.channels.testFail'),
    })
  } catch {
    $q.notify({ type: 'negative', message: t('profile.channels.testFail') })
  }
}

async function unlink(channel: NotifyChannelName) {
  try {
    applyChannels(await unlinkNotifyChannel(channel))
  } catch {
    $q.notify({ type: 'negative', message: t('profile.channels.saveError') })
  }
}

async function connectTelegram() {
  try {
    linkingTelegram.value = true
    const link = await startTelegramLink()
    window.open(link.url, '_blank', 'noopener')
    const started = Date.now()
    if (pollTimer) window.clearInterval(pollTimer)
    pollTimer = window.setInterval(async () => {
      await loadChannels()
      if (channelState.TELEGRAM.linked || Date.now() - started > 120000) {
        if (pollTimer) window.clearInterval(pollTimer)
        pollTimer = undefined
        linkingTelegram.value = false
      }
    }, 3000)
  } catch {
    linkingTelegram.value = false
    $q.notify({ type: 'negative', message: t('profile.channels.telegramError') })
  }
}
</script>
