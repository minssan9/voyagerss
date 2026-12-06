import service from '@/api/common/axios-voyagerss'

export type CheckoutProduct = 'MEMBERSHIP' | 'HOURLY'
export type PaymentStatus = 'COMPLETED' | 'REFUND_PENDING' | 'REFUNDED' | 'REFUND_REJECTED'

export interface ConsultingPayment {
  id: number
  paddleTransactionId: string
  paddleSubscriptionId: string | null
  email: string | null
  product: CheckoutProduct | 'OTHER'
  quantity: number
  /** 최소 통화 단위 (cent) */
  amount: number
  currency: string
  status: PaymentStatus
  refundReason: string | null
  billedAt: string | null
  createdAt: string
}

export interface ConsultingSubscription {
  id: number
  paddleSubscriptionId: string
  email: string | null
  status: string
  nextBilledAt: string | null
  currentPeriodEndsAt: string | null
  scheduledCancel: boolean
  canceledAt: string | null
  createdAt: string
}

export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }

export const MAX_HOURS = 40

/** product_price (module=consulting) — amount 는 최소 통화 단위 */
export interface ProductPrice {
  productCode: CheckoutProduct
  billingPeriod: 'MONTH' | 'YEAR' | 'ONE_TIME'
  unit: 'EACH' | 'HOUR'
  currency: string
  amount: number
  trialDays: number | null
  /** Paddle price 연결 여부 */
  ready: boolean
}

export async function fetchPrices() {
  const { data } = await service.get<ProductPrice[]>('/consulting/payments/prices')
  return data
}

export async function createCheckout(product: CheckoutProduct, hours?: number) {
  const { data } = await service.post<{ transactionId: string }>('/consulting/payments/checkout', { product, hours })
  return data
}

export async function fetchMyPayments() {
  const { data } = await service.get<{ payments: ConsultingPayment[]; subscriptions: ConsultingSubscription[] }>('/consulting/payments/me')
  return data
}

export async function cancelMySubscription(id: number) {
  const { data } = await service.post<ConsultingSubscription>(`/consulting/payments/me/subscriptions/${id}/cancel`)
  return data
}

export async function resumeMySubscription(id: number) {
  const { data } = await service.post<ConsultingSubscription>(`/consulting/payments/me/subscriptions/${id}/resume`)
  return data
}

export async function fetchPayments(params: { status?: string; product?: string; q?: string; page?: number; pageSize?: number }) {
  const { data } = await service.get<Paged<ConsultingPayment>>('/consulting/payments', { params })
  return data
}

export async function fetchSubscriptions(params: { status?: string; page?: number; pageSize?: number }) {
  const { data } = await service.get<Paged<ConsultingSubscription>>('/consulting/payments/subscriptions', { params })
  return data
}

export async function refundPayment(id: number, reason: string) {
  const { data } = await service.post<ConsultingPayment>(`/consulting/payments/${id}/refund`, { reason })
  return data
}

export async function cancelSubscriptionByAdmin(id: number) {
  const { data } = await service.post<ConsultingSubscription>(`/consulting/payments/subscriptions/${id}/cancel`)
  return data
}

/** 예) formatMoney(12000, 'USD', 'ko') → "US$120.00" */
export function formatMoney(amount: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount / 100)
}
