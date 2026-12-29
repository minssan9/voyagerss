<template>
  <q-page padding>
    <div class="row items-center justify-between q-mb-lg">
      <div>
        <h4 class="q-my-none">{{ t('paymentAdmin.title') }}</h4>
        <p class="text-grey-7 q-mb-none">{{ t('paymentAdmin.subtitle') }}</p>
      </div>
      <q-btn color="primary" icon="refresh" :label="t('paymentAdmin.refresh')" :loading="loading" @click="load" />
    </div>

    <q-tabs v-model="tab" align="left" class="q-mb-md" @update:model-value="reload">
      <q-tab name="payments" :label="t('paymentAdmin.tab.payments')" />
      <q-tab name="subscriptions" :label="t('paymentAdmin.tab.subscriptions')" />
    </q-tabs>

    <q-card>
      <q-card-section class="row items-center q-gutter-md">
        <q-select
          v-model="statusFilter"
          :options="statusOptions"
          :label="t('paymentAdmin.statusFilter')"
          dense
          outlined
          emit-value
          map-options
          class="admin-filter"
          @update:model-value="reload"
        />
        <q-input
          v-if="tab === 'payments'"
          v-model="query"
          dense
          outlined
          clearable
          debounce="400"
          :label="t('paymentAdmin.search')"
          @update:model-value="reload"
        />
      </q-card-section>

      <q-card-section>
        <q-table
          v-if="tab === 'payments'"
          :rows="payments"
          :columns="paymentColumns"
          row-key="id"
          flat
          bordered
          :loading="loading"
          v-model:pagination="pagination"
          @request="onRequest"
        >
          <template #body-cell-status="props">
            <q-td :props="props">
              <q-badge :color="paymentColor(props.row.status)" :label="t(`billing.status.${props.row.status}`)" />
              <q-tooltip v-if="props.row.refundReason">{{ props.row.refundReason }}</q-tooltip>
            </q-td>
          </template>
          <template #body-cell-actions="props">
            <q-td :props="props">
              <q-btn
                v-if="props.row.status === 'COMPLETED' || props.row.status === 'REFUND_REJECTED'"
                flat
                dense
                color="negative"
                :label="t('paymentAdmin.refund')"
                data-test="admin-refund"
                @click="openRefund(props.row)"
              />
            </q-td>
          </template>
        </q-table>

        <q-table
          v-else
          :rows="subscriptions"
          :columns="subscriptionColumns"
          row-key="id"
          flat
          bordered
          :loading="loading"
          v-model:pagination="pagination"
          @request="onRequest"
        >
          <template #body-cell-status="props">
            <q-td :props="props">
              <q-badge
                :color="subscriptionColor(props.row.status, props.row.scheduledCancel)"
                :label="t(`billing.subStatus.${props.row.scheduledCancel && props.row.status !== 'canceled' ? 'scheduled_cancel' : props.row.status}`)"
              />
            </q-td>
          </template>
          <template #body-cell-actions="props">
            <q-td :props="props">
              <q-btn
                v-if="props.row.status !== 'canceled' && !props.row.scheduledCancel"
                flat
                dense
                color="negative"
                :label="t('billing.cancelRenewal')"
                @click="confirmCancel(props.row)"
              />
            </q-td>
          </template>
        </q-table>
      </q-card-section>
    </q-card>

    <q-dialog v-model="refundOpen" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="dialog-card small">
        <q-card-section class="dialog-title">
          <div class="text-h6">{{ t('paymentAdmin.refundTitle') }}</div>
          <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
        </q-card-section>
        <q-card-section class="dialog-content">
          <div class="dialog-form">
            <div v-if="refundTarget" class="dialog-section">
              <div class="dialog-section__header">
                <q-icon name="receipt_long" size="18px" color="primary" />
                <span class="dialog-section__title">{{ t('events.basicInfo') }}</span>
              </div>
              <div class="dialog-section__body">
                <p class="q-ma-none">
                  {{ refundTarget.email ?? '-' }} · {{ formatMoney(refundTarget.amount, refundTarget.currency, locale) }}
                </p>
              </div>
            </div>

            <div class="dialog-section">
              <div class="dialog-section__header">
                <q-icon name="notes" size="18px" color="primary" />
                <span class="dialog-section__title">{{ t('paymentAdmin.refundReason') }}</span>
              </div>
              <div class="dialog-section__body">
                <q-input v-model="refundReason" type="textarea" outlined autogrow maxlength="500" :label="t('paymentAdmin.refundReason')" />
                <p class="dialog-section__desc">{{ t('paymentAdmin.refundHelp') }}</p>
              </div>
            </div>
          </div>
        </q-card-section>
        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('paymentAdmin.close')" v-close-popup />
          <q-btn unelevated no-caps color="negative" :label="t('paymentAdmin.refund')" :disable="!refundReason.trim()" :loading="refunding" @click="submitRefund" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import {
  cancelSubscriptionByAdmin, fetchPayments, fetchSubscriptions, formatMoney, refundPayment,
  type ConsultingPayment, type ConsultingSubscription,
} from '@/api/consulting/consulting-payment-api'
import { paymentColor, productLabelKey, subscriptionColor } from '@/utils/consulting-payment-ui'

const { t, locale } = useI18n()
const $q = useQuasar()

const tab = ref<'payments' | 'subscriptions'>('payments')
const statusFilter = ref('')
const query = ref('')
const loading = ref(false)
const payments = ref<ConsultingPayment[]>([])
const subscriptions = ref<ConsultingSubscription[]>([])
const pagination = ref({ page: 1, rowsPerPage: 20, rowsNumber: 0 })

const PAYMENT_STATUSES = ['COMPLETED', 'REFUND_PENDING', 'REFUNDED', 'REFUND_REJECTED']
const SUB_STATUSES = ['active', 'past_due', 'paused', 'canceled']
const statusOptions = computed(() => [
  { label: t('paymentAdmin.all'), value: '' },
  ...(tab.value === 'payments'
    ? PAYMENT_STATUSES.map((s) => ({ label: t(`billing.status.${s}`), value: s }))
    : SUB_STATUSES.map((s) => ({ label: t(`billing.subStatus.${s}`), value: s }))),
])

const fmtDateTime = (v: string | null) => (v ? new Date(v).toLocaleString(locale.value) : '-')
const paymentColumns = computed(() => [
  { name: 'createdAt', label: t('billing.col.date'), field: (r: ConsultingPayment) => fmtDateTime(r.billedAt ?? r.createdAt), align: 'left' as const },
  { name: 'email', label: t('paymentAdmin.col.email'), field: 'email', align: 'left' as const },
  { name: 'product', label: t('billing.col.product'), field: (r: ConsultingPayment) => t(productLabelKey(r.product), { n: r.quantity }), align: 'left' as const },
  { name: 'amount', label: t('billing.col.amount'), field: (r: ConsultingPayment) => formatMoney(r.amount, r.currency, locale.value), align: 'right' as const },
  { name: 'status', label: t('billing.col.status'), field: 'status', align: 'center' as const },
  { name: 'txn', label: 'Paddle', field: 'paddleTransactionId', align: 'left' as const },
  { name: 'actions', label: '', field: 'id', align: 'right' as const },
])
const subscriptionColumns = computed(() => [
  { name: 'createdAt', label: t('paymentAdmin.col.started'), field: (r: ConsultingSubscription) => fmtDateTime(r.createdAt), align: 'left' as const },
  { name: 'email', label: t('paymentAdmin.col.email'), field: 'email', align: 'left' as const },
  { name: 'status', label: t('billing.col.status'), field: 'status', align: 'center' as const },
  { name: 'next', label: t('paymentAdmin.col.nextBilled'), field: (r: ConsultingSubscription) => fmtDateTime(r.nextBilledAt), align: 'left' as const },
  { name: 'sub', label: 'Paddle', field: 'paddleSubscriptionId', align: 'left' as const },
  { name: 'actions', label: '', field: 'id', align: 'right' as const },
])

async function load() {
  loading.value = true
  const params = { status: statusFilter.value || undefined, page: pagination.value.page, pageSize: pagination.value.rowsPerPage }
  try {
    if (tab.value === 'payments') {
      const res = await fetchPayments({ ...params, q: query.value || undefined })
      payments.value = res.items
      pagination.value.rowsNumber = res.total
    } else {
      const res = await fetchSubscriptions(params)
      subscriptions.value = res.items
      pagination.value.rowsNumber = res.total
    }
  } catch {
    $q.notify({ type: 'negative', message: t('billing.loadError') })
  } finally {
    loading.value = false
  }
}

function reload() {
  pagination.value.page = 1
  load()
}

function onRequest(props: { pagination: { page: number; rowsPerPage: number } }) {
  pagination.value.page = props.pagination.page
  pagination.value.rowsPerPage = props.pagination.rowsPerPage
  load()
}

const refundOpen = ref(false)
const refundTarget = ref<ConsultingPayment | null>(null)
const refundReason = ref('')
const refunding = ref(false)

function openRefund(row: ConsultingPayment) {
  refundTarget.value = row
  refundReason.value = ''
  refundOpen.value = true
}

async function submitRefund() {
  if (!refundTarget.value) return
  refunding.value = true
  try {
    Object.assign(refundTarget.value, await refundPayment(refundTarget.value.id, refundReason.value.trim()))
    refundOpen.value = false
    $q.notify({ type: 'positive', message: t('paymentAdmin.refundRequested') })
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e?.response?.data?.message || t('billing.actionError') })
  } finally {
    refunding.value = false
  }
}

function confirmCancel(row: ConsultingSubscription) {
  $q.dialog({ title: t('billing.cancelRenewal'), message: t('paymentAdmin.cancelConfirm', { email: row.email ?? '-' }), cancel: true })
    .onOk(async () => {
      try {
        Object.assign(row, await cancelSubscriptionByAdmin(row.id))
        $q.notify({ type: 'positive', message: t('billing.canceled') })
      } catch (e: any) {
        $q.notify({ type: 'negative', message: e?.response?.data?.message || t('billing.actionError') })
      }
    })
}

onMounted(load)
</script>
