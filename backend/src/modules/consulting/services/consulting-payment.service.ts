import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { createHmac, timingSafeEqual } from 'crypto';
import { commonPrisma, consultingPrisma as prisma } from '../../../config/prisma';
import { configService } from '../../../config/config-service';
import { I18nHttpException } from '../../common/i18n-http.exception';

export const PAYMENT_STATUSES = ['COMPLETED', 'REFUND_PENDING', 'REFUNDED', 'REFUND_REJECTED'];
const SIGNATURE_TOLERANCE_SEC = 5 * 60;
export const MAX_HOURS = 40;
export type CheckoutProduct = 'MEMBERSHIP' | 'HOURLY';
const CHECKOUT_PRODUCTS: string[] = ['MEMBERSHIP', 'HOURLY'];
const MODULE = 'consulting';

export type PaddleEvent = { event_id?: string; event_type: string; occurred_at?: string; data: any };

/**
 * Paddle-Signature 헤더 검증 — "ts=1671552777;h1=<hex hmac-sha256(ts:rawBody)>"
 * 예) verifyPaddleSignature(raw, req.headers['paddle-signature'], secret)
 */
export function verifyPaddleSignature(rawBody: Buffer | string, header: string | undefined, secret: string, nowSec = Date.now() / 1000): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(';').map((p) => p.split('=') as [string, string]));
  const ts = Number(parts.ts);
  if (!parts.h1 || !Number.isFinite(ts) || Math.abs(nowSec - ts) > SIGNATURE_TOLERANCE_SEC) return false;
  const expected = createHmac('sha256', secret).update(`${parts.ts}:${rawBody.toString()}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(parts.h1));
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Paddle adjustment status → 결제 상태 */
export function refundStatusOf(adjustmentStatus: string): string | null {
  switch (adjustmentStatus) {
    case 'pending_approval': return 'REFUND_PENDING';
    case 'approved': return 'REFUNDED';
    case 'rejected': return 'REFUND_REJECTED';
    default: return null;
  }
}

const toDate = (v: unknown) => (v ? new Date(String(v)) : null);

@Injectable()
export class ConsultingPaymentService {
  private readonly logger = new Logger(ConsultingPaymentService.name);

  private async productOf(priceId: string | undefined): Promise<string> {
    if (!priceId) return 'OTHER';
    const row = await commonPrisma.productPrice.findUnique({ where: { paddlePriceId: priceId } });
    return row?.module === MODULE ? row.productCode : 'OTHER';
  }

  /** 랜딩 표시용 활성 가격 (product_price, module=consulting) */
  async listPrices() {
    const rows = await commonPrisma.productPrice.findMany({ where: { module: MODULE, active: true }, orderBy: { sortOrder: 'asc' } });
    return rows.map((r) => ({
      productCode: r.productCode,
      billingPeriod: r.billingPeriod,
      unit: r.unit,
      currency: r.currency,
      amount: r.amount,
      trialDays: r.trialDays,
      ready: !!r.paddlePriceId,
    }));
  }

  private paddleApi() {
    const apiKey = configService.get('PADDLE_API_KEY');
    if (!apiKey) throw new I18nHttpException('consulting.payment.notConfigured', HttpStatus.SERVICE_UNAVAILABLE);
    const baseURL = configService.get('PADDLE_ENV') === 'production' ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com';
    return axios.create({ baseURL, timeout: 15_000, headers: { Authorization: `Bearer ${apiKey}` } });
  }

  verify(rawBody: Buffer | undefined, signature: string | undefined): boolean {
    return !!rawBody && verifyPaddleSignature(rawBody, signature, configService.get('PADDLE_WEBHOOK_SECRET') ?? '');
  }

  async handleEvent(event: PaddleEvent): Promise<void> {
    const type = event.event_type ?? '';
    if (type === 'transaction.completed') return this.onTransactionCompleted(event.data);
    if (type.startsWith('subscription.')) return this.onSubscription(event.data, toDate(event.occurred_at));
    if (type === 'adjustment.created' || type === 'adjustment.updated') return this.onAdjustment(event.data);
  }

  private async onTransactionCompleted(tx: any) {
    const custom = tx.custom_data ?? {};
    const subId: string | null = tx.subscription_id ?? null;
    // 자동갱신 거래에 custom_data 가 없으면 구독에서 사용자 정보를 가져온다
    const sub = subId && !custom.userId
      ? await prisma.consultingSubscription.findUnique({ where: { paddleSubscriptionId: subId } })
      : null;
    const item = tx.items?.[0] ?? tx.details?.line_items?.[0];
    const data = {
      paddleSubscriptionId: subId,
      identityUserId: custom.userId ?? sub?.identityUserId ?? null,
      email: custom.email ?? sub?.email ?? null,
      product: await this.productOf(item?.price?.id ?? item?.price_id),
      quantity: Number(item?.quantity ?? 1),
      amount: Number(tx.details?.totals?.grand_total ?? tx.details?.totals?.total ?? 0),
      currency: String(tx.currency_code ?? 'USD'),
      billedAt: toDate(tx.billed_at),
    };
    await prisma.consultingPayment.upsert({
      where: { paddleTransactionId: tx.id },
      create: { paddleTransactionId: tx.id, ...data },
      update: data,
    });
    // subscription.created 가 먼저 와서 사용자 없이 저장된 구독을 채운다
    if (subId && data.identityUserId) {
      await prisma.consultingSubscription.updateMany({
        where: { paddleSubscriptionId: subId, identityUserId: null },
        data: { identityUserId: data.identityUserId, email: data.email },
      });
    }
  }

  private async onSubscription(s: any, eventAt: Date | null) {
    const existing = await prisma.consultingSubscription.findUnique({ where: { paddleSubscriptionId: s.id } });
    if (existing?.eventAt && eventAt && existing.eventAt > eventAt) return;
    const custom = s.custom_data ?? {};
    const data = {
      identityUserId: custom.userId ?? existing?.identityUserId ?? null,
      email: custom.email ?? existing?.email ?? null,
      status: String(s.status),
      priceId: s.items?.[0]?.price?.id ?? null,
      nextBilledAt: toDate(s.next_billed_at),
      currentPeriodEndsAt: toDate(s.current_billing_period?.ends_at),
      scheduledCancel: s.scheduled_change?.action === 'cancel',
      canceledAt: toDate(s.canceled_at),
      eventAt,
    };
    await prisma.consultingSubscription.upsert({
      where: { paddleSubscriptionId: s.id },
      create: { paddleSubscriptionId: s.id, ...data },
      update: data,
    });
  }

  private async onAdjustment(adj: any) {
    if (adj.action !== 'refund') return;
    const status = refundStatusOf(adj.status);
    if (!status) return;
    const { count } = await prisma.consultingPayment.updateMany({
      where: { paddleTransactionId: adj.transaction_id },
      data: { status, refundAdjustmentId: adj.id, refundReason: adj.reason ?? undefined },
    });
    if (!count) this.logger.warn(`refund adjustment ${adj.id} for unknown transaction ${adj.transaction_id}`);
  }

  // ─── 사용자 ─────────────────────────────────────────

  /**
   * 서버에서 Paddle 거래를 만들어 사용자 정보를 고정한다 (클라이언트 customData 위조 방지)
   * 예) createCheckout({ identityUserId, email }, 'HOURLY', 3) → { transactionId: 'txn_...' }
   */
  async createCheckout(user: { identityUserId: string; email: string }, product: string, hours?: number) {
    if (!CHECKOUT_PRODUCTS.includes(product)) {
      throw new I18nHttpException('consulting.payment.invalidProduct', HttpStatus.BAD_REQUEST);
    }
    const quantity = product === 'HOURLY' ? Number(hours) : 1;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_HOURS) {
      throw new I18nHttpException('consulting.payment.invalidHours', HttpStatus.BAD_REQUEST, { max: MAX_HOURS });
    }
    const row = await commonPrisma.productPrice.findFirst({
      where: { module: MODULE, productCode: product, active: true, paddlePriceId: { not: null } },
      orderBy: { sortOrder: 'asc' },
    });
    const priceId = row?.paddlePriceId;
    if (!priceId) throw new I18nHttpException('consulting.payment.notConfigured', HttpStatus.SERVICE_UNAVAILABLE);
    const { data } = await this.paddleApi().post('/transactions', {
      items: [{ price_id: priceId, quantity }],
      custom_data: { userId: user.identityUserId, email: user.email },
    });
    return { transactionId: data?.data?.id as string };
  }

  async findMine(identityUserId: string) {
    const [payments, subscriptions] = await Promise.all([
      prisma.consultingPayment.findMany({ where: { identityUserId }, orderBy: { createdAt: 'desc' }, take: 100 }),
      prisma.consultingSubscription.findMany({ where: { identityUserId }, orderBy: { createdAt: 'desc' } }),
    ]);
    return { payments, subscriptions };
  }

  private async ownedSubscription(id: number, identityUserId?: string) {
    const sub = await prisma.consultingSubscription.findUnique({ where: { id } });
    if (!sub || (identityUserId !== undefined && sub.identityUserId !== identityUserId)) {
      throw new I18nHttpException('consulting.payment.notFound', HttpStatus.NOT_FOUND);
    }
    return sub;
  }

  /** 자동갱신 해지 — 현재 결제 기간이 끝나면 종료 (identityUserId 생략 = 관리자) */
  async cancelSubscription(id: number, identityUserId?: string) {
    const sub = await this.ownedSubscription(id, identityUserId);
    if (sub.status === 'canceled') return sub;
    await this.paddleApi().post(`/subscriptions/${sub.paddleSubscriptionId}/cancel`, { effective_from: 'next_billing_period' });
    return prisma.consultingSubscription.update({ where: { id }, data: { scheduledCancel: true } });
  }

  /** 예약된 해지 취소 — 자동갱신 재개 */
  async resumeSubscription(id: number, identityUserId?: string) {
    const sub = await this.ownedSubscription(id, identityUserId);
    if (sub.status === 'canceled') throw new I18nHttpException('consulting.payment.alreadyCanceled', HttpStatus.BAD_REQUEST);
    await this.paddleApi().patch(`/subscriptions/${sub.paddleSubscriptionId}`, { scheduled_change: null });
    return prisma.consultingSubscription.update({ where: { id }, data: { scheduledCancel: false } });
  }

  // ─── 관리자 ─────────────────────────────────────────

  async findAll(opts: { status?: string; product?: string; q?: string; page?: number; pageSize?: number }) {
    const page = Math.max(1, opts.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
    const where: any = {};
    if (opts.status && PAYMENT_STATUSES.includes(opts.status)) where.status = opts.status;
    if (opts.product) where.product = opts.product;
    if (opts.q) where.OR = [{ email: { contains: opts.q } }, { paddleTransactionId: { contains: opts.q } }];
    const [items, total] = await Promise.all([
      prisma.consultingPayment.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.consultingPayment.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  async findSubscriptions(opts: { status?: string; page?: number; pageSize?: number }) {
    const page = Math.max(1, opts.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
    const where = opts.status ? { status: opts.status } : {};
    const [items, total] = await Promise.all([
      prisma.consultingSubscription.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.consultingSubscription.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  /** 전액 환불 요청 — Paddle 승인 결과는 adjustment webhook 으로 반영 */
  async refund(id: number, reason: string) {
    const payment = await prisma.consultingPayment.findUnique({ where: { id } });
    if (!payment) throw new I18nHttpException('consulting.payment.notFound', HttpStatus.NOT_FOUND);
    if (payment.status !== 'COMPLETED' && payment.status !== 'REFUND_REJECTED') {
      throw new I18nHttpException('consulting.payment.notRefundable', HttpStatus.BAD_REQUEST);
    }
    const text = String(reason ?? '').trim().slice(0, 500);
    if (!text) throw new I18nHttpException('consulting.payment.reasonRequired', HttpStatus.BAD_REQUEST);
    const { data } = await this.paddleApi().post('/adjustments', {
      action: 'refund', type: 'full', transaction_id: payment.paddleTransactionId, reason: text,
    });
    const adj = data?.data ?? {};
    return prisma.consultingPayment.update({
      where: { id },
      data: { status: refundStatusOf(adj.status) ?? 'REFUND_PENDING', refundAdjustmentId: adj.id ?? null, refundReason: text },
    });
  }
}
