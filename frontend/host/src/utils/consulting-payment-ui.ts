export const paymentColor = (status: string) =>
  ({ COMPLETED: 'positive', REFUND_PENDING: 'warning', REFUNDED: 'grey-7', REFUND_REJECTED: 'negative' } as Record<string, string>)[status] ?? 'grey'

export const subscriptionColor = (status: string, scheduledCancel: boolean) =>
  status === 'canceled' ? 'grey-7' : scheduledCancel ? 'warning' : status === 'active' ? 'positive' : 'negative'

export const productLabelKey = (product: string) =>
  product === 'MEMBERSHIP' ? 'billing.product.MEMBERSHIP' : product === 'HOURLY' ? 'billing.product.HOURLY' : 'billing.product.OTHER'
