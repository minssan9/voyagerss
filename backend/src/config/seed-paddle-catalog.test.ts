import { toPaddlePrice } from './seed-paddle-catalog';

jest.mock('./prisma', () => ({ commonPrisma: {} }));

const base = {
  productName: 'AI Consulting Annual Membership',
  unit: 'EACH',
  currency: 'USD',
  amount: 2000,
  priceOverrides: [{ country: 'GB', currency: 'GBP', amount: 1500 }],
  trialDays: 7,
};

describe('toPaddlePrice', () => {
  it('maps a yearly price with trial and country overrides to minor-unit strings', () => {
    expect(toPaddlePrice({ ...base, billingPeriod: 'YEAR' }, 'pro_1')).toMatchObject({
      product_id: 'pro_1',
      unit_price: { amount: '2000', currency_code: 'USD' },
      unit_price_overrides: [{ country_codes: ['GB'], unit_price: { amount: '1500', currency_code: 'GBP' } }],
      billing_cycle: { interval: 'year', frequency: 1 },
      trial_period: { interval: 'day', frequency: 7 },
    });
  });

  it('omits billing cycle and trial for one-time hourly prices and allows hour quantities', () => {
    const body: any = toPaddlePrice({ ...base, billingPeriod: 'ONE_TIME', unit: 'HOUR', amount: 4000 }, 'pro_2');
    expect(body.billing_cycle).toBeUndefined();
    expect(body.trial_period).toBeUndefined();
    expect(body.quantity).toEqual({ minimum: 1, maximum: 100 });
  });

  it('rejects unknown billing periods', () => {
    expect(() => toPaddlePrice({ ...base, billingPeriod: 'WEEK' }, 'pro_3')).toThrow();
  });
});
