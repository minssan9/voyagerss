import { AssetService, buildAlertMessage, kstToday, summarize } from './asset.service';
import type { TossHoldingItem } from './toss-client';

const tx: any[] = [];
jest.mock('../../../config/prisma', () => ({
  assetPrisma: {
    $transaction: async (ops: any[]) => tx.push(ops),
    assetDailySummary: { upsert: (a: any) => ({ op: 'upsert', a }) },
    assetHoldingSnapshot: { deleteMany: (a: any) => ({ op: 'delete', a }), createMany: (a: any) => ({ op: 'create', a }) },
  },
}));
const cfg: Record<string, string> = {};
jest.mock('../../../config/config-service', () => ({ configService: { get: (k: string, d?: string) => cfg[k] ?? d } }));
const tgSend = jest.fn();
const slackPost = jest.fn();
jest.mock('axios', () => ({
  __esModule: true,
  default: { post: (url: string, ...a: any[]) => (url.startsWith('https://api.telegram.org/') ? tgSend(url, ...a) : slackPost(url, ...a)) },
}));

const item = (o: Partial<TossHoldingItem> & { currency: 'KRW' | 'USD' }, amount: string, purchase: string, rate: string, daily: string): TossHoldingItem => ({
  symbol: o.symbol ?? '005930',
  name: o.name ?? '삼성전자',
  marketCountry: o.currency === 'KRW' ? 'KR' : 'US',
  currency: o.currency,
  quantity: '10',
  lastPrice: '1',
  averagePurchasePrice: '1',
  marketValue: { purchaseAmount: purchase, amount, amountAfterCost: amount },
  profitLoss: { amount: String(Number(amount) - Number(purchase)), amountAfterCost: '0', rate, rateAfterCost: rate },
  dailyProfitLoss: { amount: daily, rate: '0.01' },
});

describe('asset summarize / alert', () => {
  const krw = item({ currency: 'KRW' }, '720000', '650000', '0.1077', '7000');
  const usd = item({ currency: 'USD', symbol: 'AAPL', name: 'Apple' }, '100', '125', '-0.2', '-1');

  it('converts USD holdings with exchange rate', () => {
    const s = summarize(1, [krw, usd], 1400, 50000, 10);
    expect(s.marketValueKrw).toBe(720000 + 140000);
    expect(s.purchaseKrw).toBe(650000 + 175000);
    expect(s.dailyProfitKrw).toBe(7000 - 1400);
  });

  it('refuses to guess when USD rate missing', () => {
    expect(() => summarize(1, [usd], null, 0, 0)).toThrow('exchange rate');
  });

  it('flags holdings past loss threshold only', () => {
    const msg = buildAlertMessage([summarize(1, [krw, usd], 1400, 50000, 10)], { lossRate: -0.1, dailyRate: 0.05 });
    expect(msg).toContain('Apple(AAPL) 누적 -20.00%');
    expect(msg).not.toContain('삼성전자(005930)');
    expect(msg).toContain('총자산 924,000원');
  });

  it('kstToday rolls over at KST midnight', () => {
    expect(kstToday(new Date('2026-12-08T15:30:00Z')).toISOString()).toBe('2026-12-09T00:00:00.000Z');
  });

  it('sync replaces the day snapshot per brokerage account', async () => {
    const svc = new AssetService();
    svc.toss = {
      getAccounts: async () => [{ accountNo: 'x', accountSeq: 1, accountType: 'BROKERAGE' }, { accountNo: 'y', accountSeq: 2, accountType: 'PENSION_SAVINGS' }],
      getHoldings: async () => ({ items: [krw, usd] }),
      getBuyingPower: async () => ({ currency: 'KRW', cashBuyingPower: '0' }),
      getUsdKrw: async () => 1400,
    } as any;
    const r = await svc.sync(false);
    expect(r).toMatchObject({ accounts: 1, holdings: 2 });
    const [upsert, del, create] = tx[0];
    expect(upsert.a.create.marketValueKrw).toBe(860000);
    expect(del.op).toBe('delete');
    expect(create.a.data.map((d: any) => d.marketValueKrw)).toEqual([720000, 140000]);
  });

  describe('notify', () => {
    beforeEach(() => {
      Object.keys(cfg).forEach((k) => delete cfg[k]);
      tgSend.mockReset().mockResolvedValue({ message_id: 1 });
      slackPost.mockReset().mockResolvedValue({ status: 200 });
    });

    it('sends to existing Telegram bot and Slack webhook', async () => {
      Object.assign(cfg, { TELEGRAM_BOT_TOKEN: 't', ASSET_TELEGRAM_CHAT_ID: '42', SLACK_WEBHOOK_URL: 'https://hooks.slack/x' });
      expect(await new AssetService().notify('hi')).toEqual({ telegram: { status: 'sent' }, slack: { status: 'sent' } });
      expect(tgSend).toHaveBeenCalledWith('https://api.telegram.org/bott/sendMessage', { chat_id: '42', text: 'hi' }, { timeout: 5000 });
      expect(slackPost).toHaveBeenCalledWith('https://hooks.slack/x', { text: 'hi' }, { timeout: 5000 });
    });

    it('prefers ASSET_SLACK_WEBHOOK_URL and survives one channel failing', async () => {
      Object.assign(cfg, { TELEGRAM_BOT_TOKEN: 't', ASSET_TELEGRAM_CHAT_ID: '42', SLACK_WEBHOOK_URL: 'shared', ASSET_SLACK_WEBHOOK_URL: 'mine' });
      tgSend.mockRejectedValue(Object.assign(new Error('Request failed with status code 400'), { response: { data: { ok: false, description: 'Bad Request: chat not found' } } }));
      expect(await new AssetService().notify('hi')).toEqual({ telegram: { status: 'failed', error: 'Bad Request: chat not found' }, slack: { status: 'sent' } });
      expect(slackPost.mock.calls[0][0]).toBe('mine');
    });

    it('skips unconfigured channels', async () => {
      expect(await new AssetService().notify('hi')).toEqual({ telegram: { status: 'skipped' }, slack: { status: 'skipped' } });
      expect(tgSend).not.toHaveBeenCalled();
      expect(slackPost).not.toHaveBeenCalled();
    });

    it('testNotify sends a sample message without touching account data', async () => {
      Object.assign(cfg, { SLACK_WEBHOOK_URL: 'https://hooks.slack/x' });
      const r = await new AssetService().testNotify();
      expect(r.slack).toEqual({ status: 'sent' });
      expect(slackPost.mock.calls[0][1].text).toContain('알림 테스트');
      expect(tx.length).toBe(1);
    });

    it('slack failure reports axios message', async () => {
      Object.assign(cfg, { SLACK_WEBHOOK_URL: 'https://hooks.slack/x' });
      slackPost.mockRejectedValue(Object.assign(new Error('Request failed with status code 404'), { response: { data: 'no_service' } }));
      expect((await new AssetService().notify('hi')).slack).toEqual({ status: 'failed', error: 'no_service' });
    });
  });
});
