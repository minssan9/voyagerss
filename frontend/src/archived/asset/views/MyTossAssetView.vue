<template>
  <q-page padding>
    <div class="row items-center justify-between q-mb-lg">
      <div>
        <h4 class="q-my-none">{{ t('asset.my.title') }}</h4>
        <p class="text-grey-7 q-mb-none">{{ t('asset.my.subtitle') }}</p>
        <q-btn flat dense no-caps icon="help_outline" :label="t('asset.my.guide')" href="/guides/toss-open-api.html" target="_blank" rel="noopener" data-test="toss-guide" />
        <q-btn flat dense no-caps icon="open_in_new" :label="t('asset.my.apply')" href="https://www.tossinvest.com" target="_blank" rel="noopener noreferrer" data-test="toss-apply" />
      </div>
      <div v-if="snapshots" class="row q-gutter-sm">
        <q-btn outline color="primary" icon="lock" :label="t('asset.my.lock')" data-test="toss-lock" @click="lock" />
        <q-btn color="primary" icon="refresh" :label="t('asset.my.refresh')" :loading="busy" data-test="toss-refresh" @click="refresh" />
      </div>
    </div>

    <q-card v-if="!snapshots" flat bordered class="q-pa-md" style="max-width: 480px">
      <q-form v-if="!stored" class="q-gutter-md" data-test="toss-setup-form" @submit="setup">
        <div class="text-subtitle1">{{ t('asset.my.setupTitle') }}</div>
        <q-input v-model="clientId" outlined :label="t('asset.my.clientId')" autocomplete="off" :rules="[required]" data-test="toss-client-id" />
        <q-input v-model="clientSecret" outlined type="password" :label="t('asset.my.clientSecret')" autocomplete="off" :rules="[required]" data-test="toss-client-secret" />
        <q-input v-model="passphrase" outlined type="password" :label="t('asset.my.passphrase')" autocomplete="new-password" :hint="t('asset.my.passphraseHint')" :rules="[minLen]" data-test="toss-passphrase" />
        <q-input v-model="passphrase2" outlined type="password" :label="t('asset.my.passphraseConfirm')" autocomplete="new-password" :rules="[(v: string) => v === passphrase || t('asset.my.mismatch')]" data-test="toss-passphrase-confirm" />
        <q-btn type="submit" color="primary" :label="t('asset.my.saveAndConnect')" :loading="busy" data-test="toss-setup-submit" />
      </q-form>

      <q-form v-else class="q-gutter-md" data-test="toss-unlock-form" @submit="unlock">
        <div class="text-subtitle1">{{ t('asset.my.unlockTitle') }}</div>
        <q-input v-model="passphrase" outlined type="password" :label="t('asset.my.passphrase')" autocomplete="current-password" autofocus data-test="toss-unlock-passphrase" />
        <div class="row justify-between items-center">
          <q-btn flat color="negative" :label="t('asset.my.forget')" data-test="toss-forget" @click="forget" />
          <q-btn type="submit" color="primary" :label="t('asset.my.unlock')" :loading="busy" data-test="toss-unlock-submit" />
        </div>
      </q-form>
      <p class="text-caption text-grey-7 q-mt-md q-mb-none">{{ t('asset.my.deviceOnly') }}</p>
    </q-card>

    <template v-else>
      <div class="row q-col-gutter-md q-mb-md">
        <div v-for="kpi in kpis" :key="kpi.label" class="col-12 col-sm-6 col-md">
          <q-card flat bordered>
            <q-card-section>
              <div class="text-caption text-grey-7">{{ kpi.label }}</div>
              <div class="text-h6" :class="kpi.tone">{{ won(kpi.value) }}</div>
            </q-card-section>
          </q-card>
        </div>
      </div>
      <q-card flat bordered>
        <q-table :rows="rows" :columns="columns" row-key="key" flat :pagination="{ rowsPerPage: 0 }" hide-bottom data-test="toss-holdings">
          <template #body-cell-profitRate="props"><q-td :props="props" :class="tone(props.value)">{{ pct(props.value) }}</q-td></template>
          <template #body-cell-dailyProfitRate="props"><q-td :props="props" :class="tone(props.value)">{{ pct(props.value) }}</q-td></template>
        </q-table>
      </q-card>
    </template>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useUserStore } from '@/stores/common/store_user'
import { tossApi, type TossAccountSnapshot } from '../api/client'
import { tossVault, type TossCredentials } from '../api/toss-vault'

const { t } = useI18n()
const $q = useQuasar()
const userStore = useUserStore()
const userKey = computed(() => userStore.accountId ?? '')

// 복호화된 키와 토큰은 메모리에만. 페이지를 새로 열면 다시 잠금 해제 필요
let creds: TossCredentials | null = null
let token: { value: string; expiresAt: number } | null = null

const stored = ref(tossVault.has(userKey.value))
const snapshots = ref<TossAccountSnapshot[] | null>(null)
const busy = ref(false)
const clientId = ref('')
const clientSecret = ref('')
const passphrase = ref('')
const passphrase2 = ref('')

const required = (v: string) => !!v || t('asset.my.required')
const minLen = (v: string) => !v || v.length >= 4 || t('asset.my.tooShort')
const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`
const pct = (r: number) => `${r >= 0 ? '+' : ''}${(r * 100).toFixed(2)}%`
const tone = (n: number) => (n > 0 ? 'text-red-7' : n < 0 ? 'text-blue-7' : '')

async function fetchSummary() {
  if (!creds) return
  // 토스는 client 당 유효 토큰 1개 — 만료 전까지 재사용, 실패 시 한 번만 재발급
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!token || Date.now() >= token.expiresAt || attempt > 0) {
      const r = await tossApi.token(creds.clientId, creds.clientSecret)
      token = { value: r.accessToken, expiresAt: Date.now() + (r.expiresIn - 60) * 1000 }
    }
    try {
      snapshots.value = await tossApi.summary(token.value)
      return
    } catch (e) {
      if (attempt > 0) throw e
    }
  }
}

async function withBusy(fn: () => Promise<void>) {
  busy.value = true
  try {
    await fn()
  } finally {
    busy.value = false
  }
}

const setup = () =>
  withBusy(async () => {
    creds = { clientId: clientId.value.trim(), clientSecret: clientSecret.value.trim() }
    await fetchSummary() // 저장 전에 키가 실제로 동작하는지 확인
    await tossVault.save(userKey.value, creds, passphrase.value)
    stored.value = true
    clientSecret.value = passphrase.value = passphrase2.value = ''
  })

const unlock = () =>
  withBusy(async () => {
    try {
      creds = await tossVault.load(userKey.value, passphrase.value)
    } catch {
      $q.notify({ type: 'negative', message: t('asset.my.wrongPassphrase') })
      return
    }
    passphrase.value = ''
    await fetchSummary()
  })

const refresh = () => withBusy(fetchSummary)

// 잠금 비밀번호 없이 저장한 경우 바로 연결
if (stored.value) {
  tossVault
    .load(userKey.value, '')
    .then((c) => {
      creds = c
      return withBusy(fetchSummary)
    })
    .catch(() => {})
}

function lock() {
  creds = token = null
  snapshots.value = null
}

function forget() {
  $q.dialog({ title: t('asset.my.forget'), message: t('asset.my.forgetConfirm'), cancel: true }).onOk(() => {
    tossVault.clear(userKey.value)
    stored.value = false
    lock()
  })
}

const totals = computed(() => {
  const s = snapshots.value ?? []
  const add = (f: (x: TossAccountSnapshot) => number) => s.reduce((a, x) => a + f(x), 0)
  return {
    marketValue: add((x) => x.marketValueKrw),
    cash: add((x) => x.cashKrw + x.cashUsd * (x.usdKrw ?? 0)),
    profit: add((x) => x.profitKrw),
    daily: add((x) => x.dailyProfitKrw),
  }
})

const kpis = computed(() => {
  const x = totals.value
  return [
    { label: t('asset.totalAsset'), value: x.marketValue + x.cash, tone: '' },
    { label: t('asset.marketValue'), value: x.marketValue, tone: '' },
    { label: t('asset.cash'), value: x.cash, tone: '' },
    { label: t('asset.profit'), value: x.profit, tone: tone(x.profit) },
    { label: t('asset.dailyProfit'), value: x.daily, tone: tone(x.daily) },
  ]
})

const rows = computed(() =>
  (snapshots.value ?? []).flatMap((s) =>
    s.items.map((i) => ({
      key: `${s.accountSeq}-${i.symbol}`,
      name: `${i.name} (${i.symbol})`,
      quantity: Number(i.quantity),
      lastPrice: i.currency === 'USD' ? `$${Number(i.lastPrice).toLocaleString('en-US', { maximumFractionDigits: 2 })}` : won(Number(i.lastPrice)),
      marketValueKrw: Number(i.marketValue.amount) * (i.currency === 'USD' ? s.usdKrw ?? 0 : 1),
      profitRate: Number(i.profitLoss.rate),
      dailyProfitRate: Number(i.dailyProfitLoss.rate),
    })),
  ),
)

const columns = computed(() => [
  { name: 'name', label: t('asset.col.name'), field: 'name', align: 'left' as const, sortable: true },
  { name: 'quantity', label: t('asset.col.quantity'), field: 'quantity', sortable: true },
  { name: 'lastPrice', label: t('asset.col.lastPrice'), field: 'lastPrice' },
  { name: 'marketValueKrw', label: t('asset.col.marketValueKrw'), field: 'marketValueKrw', format: won, sortable: true },
  { name: 'profitRate', label: t('asset.col.profitRate'), field: 'profitRate', sortable: true },
  { name: 'dailyProfitRate', label: t('asset.col.dailyProfitRate'), field: 'dailyProfitRate', sortable: true },
])
</script>
