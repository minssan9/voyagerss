import { createHmac } from 'crypto';
import { ConsultingPaymentService, refundStatusOf, verifyPaddleSignature } from './consulting-payment.service';

const store: { payments: any[]; subs: any[] } = { payments: [], subs: [] };
const upsertInto = (list: any[], key: string) => async ({ where, create, update }: any) => {
  const found = list.find((r) => r[key] === where[key]);
  if (found) return Object.assign(found, update);
  const row = { id: list.length + 1, ...create };
  list.push(row);
  return row;
};

const prices = [
  { module: 'consulting', productCode: 'MEMBERSHIP', billingPeriod: 'YEAR', unit: 'EACH', currency: 'USD', amount: 2000, trialDays: 7, active: true, sortOrder: 1, paddlePriceId: 'pri_member' },
  { module: 'consulting', productCode: 'HOURLY', billingPeriod: 'ONE_TIME', unit: 'HOUR', currency: 'USD', amount: 4000, trialDays: null, active: true, sortOrder: 2, paddlePriceId: null as string | null },
  { module: 'workschd', productCode: 'BASIC', billingPeriod: 'MONTH', unit: 'EACH', currency: 'USD', amount: 1000, trialDays: null, active: true, sortOrder: 1, paddlePriceId: 'pri_hour_other' },
];

jest.mock('../../../config/prisma', () => ({
  commonPrisma: {
    productPrice: {
      findUnique: async ({ where }: any) => prices.find((r) => r.paddlePriceId === where.paddlePriceId) ?? null,
      findFirst: async ({ where }: any) => prices.find((r) => r.module === where.module && r.productCode === where.productCode && r.paddlePriceId) ?? null,
      findMany: async ({ where }: any) => prices.filter((r) => r.module === where.module && r.active),
    },
  },
  consultingPrisma: {
    consultingPayment: {
      upsert: (a: any) => upsertInto(store.payments, 'paddleTransactionId')(a),
      updateMany: async ({ where, data }: any) => {
        const rows = store.payments.filter((r) => r.paddleTransactionId === where.paddleTransactionId);
        rows.forEach((r) => Object.assign(r, data));
        return { count: rows.length };
      },
    },
    consultingSubscription: {
      findUnique: async ({ where }: any) => store.subs.find((r) => r.paddleSubscriptionId === where.paddleSubscriptionId) ?? null,
      upsert: (a: any) => upsertInto(store.subs, 'paddleSubscriptionId')(a),
      updateMany: async ({ where, data }: any) => {
        const rows = store.subs.filter((r) => r.paddleSubscriptionId === where.paddleSubscriptionId && r.identityUserId === where.identityUserId);
        rows.forEach((r) => Object.assign(r, data));
        return { count: rows.length };
      },
    },
  },
}));
jest.mock('../../../config/config-service', () => ({ configService: { get: () => undefined } }));

const sign = (body: string, secret: string, ts: number) =>
  `ts=${ts};h1=${createHmac('sha256', secret).update(`${ts}:${body}`).digest('hex')}`;

describe('verifyPaddleSignature', () => {
  const body = '{"event_type":"transaction.completed"}';
  const now = 1_700_000_000;

  it('accepts a valid signature', () => {
    expect(verifyPaddleSignature(body, sign(body, 's3cret', now), 's3cret', now)).toBe(true);
  });

  it.each([
    ['wrong secret', sign(body, 'other', now), now],
    ['stale timestamp', sign(body, 's3cret', now - 600), now],
    ['missing header', undefined, now],
    ['garbage header', 'nonsense', now],
  ])('rejects %s', (_l, header, at) => {
    expect(verifyPaddleSignature(body, header as any, 's3cret', at as number)).toBe(false);
  });

  it('rejects a tampered body', () => {
    expect(verifyPaddleSignature(body + ' ', sign(body, 's3cret', now), 's3cret', now)).toBe(false);
  });
});

describe('ConsultingPaymentService.handleEvent', () => {
  const svc = new ConsultingPaymentService();
  beforeEach(() => { store.payments = []; store.subs = []; prices[1].paddlePriceId = 'pri_hour'; });

  const tx = (id: string, extra: any = {}) => ({
    event_type: 'transaction.completed',
    data: {
      id, currency_code: 'USD', billed_at: '2026-12-01T00:00:00Z',
      items: [{ price: { id: 'pri_hour' }, quantity: 3 }],
      details: { totals: { grand_total: '12000' } },
      custom_data: { userId: 'u1', email: 'a@b.com' },
      ...extra,
    },
  });

  it('marks transactions for another module\'s price as OTHER', async () => {
    await svc.handleEvent(tx('txn_9', { items: [{ price: { id: 'pri_hour_other' }, quantity: 1 }] }));
    expect(store.payments[0].product).toBe('OTHER');
  });

  it('records a completed transaction once even if delivered twice', async () => {
    await svc.handleEvent(tx('txn_1'));
    await svc.handleEvent(tx('txn_1'));
    expect(store.payments).toHaveLength(1);
    expect(store.payments[0]).toMatchObject({ product: 'HOURLY', quantity: 3, amount: 12000, identityUserId: 'u1' });
  });

  it('fills the user of a renewal transaction from its subscription', async () => {
    await svc.handleEvent({ event_type: 'subscription.created', occurred_at: '2026-01-01T00:00:00Z', data: { id: 'sub_1', status: 'active', custom_data: { userId: 'u9', email: 'x@y.com' }, items: [{ price: { id: 'pri_member' } }] } });
    await svc.handleEvent(tx('txn_2', { subscription_id: 'sub_1', custom_data: null, items: [{ price: { id: 'pri_member' }, quantity: 1 }] }));
    expect(store.payments[0]).toMatchObject({ product: 'MEMBERSHIP', identityUserId: 'u9', email: 'x@y.com', paddleSubscriptionId: 'sub_1' });
  });

  it('links a subscription created before its first transaction to the buyer', async () => {
    await svc.handleEvent({ event_type: 'subscription.created', occurred_at: '2026-01-01T00:00:00Z', data: { id: 'sub_3', status: 'active' } });
    await svc.handleEvent(tx('txn_4', { subscription_id: 'sub_3' }));
    expect(store.subs[0]).toMatchObject({ identityUserId: 'u1', email: 'a@b.com' });
  });

  it('ignores out-of-order subscription events and tracks scheduled cancel', async () => {
    const ev = (status: string, at: string, scheduled_change: any = null) =>
      ({ event_type: 'subscription.updated', occurred_at: at, data: { id: 'sub_2', status, scheduled_change } });
    await svc.handleEvent(ev('active', '2026-02-02T00:00:00Z', { action: 'cancel' }));
    await svc.handleEvent(ev('past_due', '2026-02-01T00:00:00Z'));
    expect(store.subs[0]).toMatchObject({ status: 'active', scheduledCancel: true });
  });

  it('applies refund adjustments to the payment', async () => {
    await svc.handleEvent(tx('txn_3'));
    await svc.handleEvent({ event_type: 'adjustment.updated', data: { id: 'adj_1', action: 'refund', status: 'approved', transaction_id: 'txn_3', reason: 'dup' } });
    expect(store.payments[0]).toMatchObject({ status: 'REFUNDED', refundAdjustmentId: 'adj_1' });
    expect(refundStatusOf('pending_approval')).toBe('REFUND_PENDING');
    expect(refundStatusOf('unknown')).toBeNull();
  });
});

describe('ConsultingPaymentService.createCheckout', () => {
  const svc = new ConsultingPaymentService();
  const user = { identityUserId: 'u1', email: 'a@b.com' };

  it.each([
    ['unknown product', 'GOLD', 1],
    ['zero hours', 'HOURLY', 0],
    ['fractional hours', 'HOURLY', 1.5],
    ['too many hours', 'HOURLY', 41],
  ])('rejects %s before calling Paddle', async (_l, product, hours) => {
    await expect(svc.createCheckout(user, product as string, hours as number)).rejects.toThrow();
  });

  it('reports not configured when the product has no Paddle price yet', async () => {
    prices[1].paddlePriceId = null;
    await expect(svc.createCheckout(user, 'HOURLY', 2)).rejects.toMatchObject({ status: 503 });
  });
});

describe('ConsultingPaymentService.listPrices', () => {
  it('lists only consulting prices and flags whether Paddle is connected', async () => {
    prices[1].paddlePriceId = null;
    const list = await new ConsultingPaymentService().listPrices();
    expect(list.map((p) => [p.productCode, p.amount, p.trialDays, p.ready])).toEqual([
      ['MEMBERSHIP', 2000, 7, true],
      ['HOURLY', 4000, null, false],
    ]);
  });
});
