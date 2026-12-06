<template>
  <q-page padding class="q-px-sm q-px-md-lg">
    <div class="row justify-center">
      <div class="col-12 col-md-10">
        <div class="row items-center justify-between q-mb-md">
          <h5 class="q-my-none">{{ t('billing.title') }}</h5>
          <q-btn flat icon="refresh" :label="t('billing.refresh')" :loading="loading" @click="load" />
        </div>

        <q-card class="q-mb-md">
          <q-card-section class="text-subtitle1">{{ t('billing.membership') }}</q-card-section>
          <q-card-section v-if="!subscriptions.length" class="text-grey-7">
            {{ t('billing.noMembership') }}
            <router-link to="/#subscribe">{{ t('billing.join') }}</router-link>
          </q-card-section>
          <q-list v-else separator>
            <q-item v-for="sub in subscriptions" :key="sub.id" data-test="billing-subscription">
              <q-item-section>
                <q-item-label>
                  <q-badge :color="subColor(sub)" :label="subLabel(sub)" />
                </q-item-label>
                <q-item-label caption>
                  <template v-if="sub.status === 'canceled'">{{ t('billing.endedAt', { date: fmtDate(sub.canceledAt) }) }}</template>
                  <template v-else-if="sub.scheduledCancel">{{ t('billing.endsAt', { date: fmtDate(sub.currentPeriodEndsAt) }) }}</template>
                  <template v-else>{{ t('billing.renewsAt', { date: fmtDate(sub.nextBilledAt) }) }}</template>
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-btn
                  v-if="sub.status !== 'canceled' && !sub.scheduledCancel"
                  outline
                  color="negative"
                  :label="t('billing.cancelRenewal')"
                  :loading="busyId === sub.id"
                  @click="confirmCancel(sub)"
                />
                <q-btn
                  v-else-if="sub.status !== 'canceled'"
                  outline
                  color="primary"
                  :label="t('billing.resumeRenewal')"
                  :loading="busyId === sub.id"
                  @click="resume(sub)"
                />
              </q-item-section>
            </q-item>
          </q-list>
        </q-card>

        <q-card>
          <q-card-section class="text-subtitle1">{{ t('billing.history') }}</q-card-section>
          <q-table :rows="payments" :columns="columns" row-key="id" flat :loading="loading" :no-data-label="t('billing.noPayments')">
            <template #body-cell-status="props">
              <q-td :props="props"><q-badge :color="paymentColor(props.row.status)" :label="t(`billing.status.${props.row.status}`)" /></q-td>
            </template>
          </q-table>
          <q-card-section class="text-caption text-grey-7">{{ t('billing.refundHelp') }}</q-card-section>
        </q-card>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import {
  cancelMySubscription, fetchMyPayments, formatMoney, resumeMySubscription,
  type ConsultingPayment, type ConsultingSubscription,
} from '@/api/consulting/consulting-payment-api'
import { paymentColor, productLabelKey, subscriptionColor } from '@/utils/consulting-payment-ui'

const { t, locale } = useI18n()
const $q = useQuasar()
const payments = ref<ConsultingPayment[]>([])
const subscriptions = ref<ConsultingSubscription[]>([])
const loading = ref(false)
const busyId = ref<number | null>(null)

const fmtDate = (v: string | null) => (v ? new Date(v).toLocaleDateString(locale.value) : '-')
const subColor = (s: ConsultingSubscription) => subscriptionColor(s.status, s.scheduledCancel)
const subLabel = (s: ConsultingSubscription) => t(`billing.subStatus.${s.scheduledCancel && s.status !== 'canceled' ? 'scheduled_cancel' : s.status}`)

const columns = computed(() => [
  { name: 'date', label: t('billing.col.date'), field: (r: ConsultingPayment) => fmtDate(r.billedAt ?? r.createdAt), align: 'left' as const },
  { name: 'product', label: t('billing.col.product'), field: (r: ConsultingPayment) => t(productLabelKey(r.product), { n: r.quantity }), align: 'left' as const },
  { name: 'amount', label: t('billing.col.amount'), field: (r: ConsultingPayment) => formatMoney(r.amount, r.currency, locale.value), align: 'right' as const },
  { name: 'status', label: t('billing.col.status'), field: 'status', align: 'center' as const },
])

async function load() {
  loading.value = true
  try {
    const data = await fetchMyPayments()
    payments.value = data.payments
    subscriptions.value = data.subscriptions
  } catch {
    $q.notify({ type: 'negative', message: t('billing.loadError') })
  } finally {
    loading.value = false
  }
}

async function run(sub: ConsultingSubscription, fn: (id: number) => Promise<ConsultingSubscription>, okKey: string) {
  busyId.value = sub.id
  try {
    Object.assign(sub, await fn(sub.id))
    $q.notify({ type: 'positive', message: t(okKey) })
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e?.response?.data?.message || t('billing.actionError') })
  } finally {
    busyId.value = null
  }
}

function confirmCancel(sub: ConsultingSubscription) {
  $q.dialog({
    title: t('billing.cancelRenewal'),
    message: t('billing.cancelConfirm', { date: fmtDate(sub.nextBilledAt) }),
    cancel: true,
  }).onOk(() => run(sub, cancelMySubscription, 'billing.canceled'))
}

const resume = (sub: ConsultingSubscription) => run(sub, resumeMySubscription, 'billing.resumed')

onMounted(load)
</script>
