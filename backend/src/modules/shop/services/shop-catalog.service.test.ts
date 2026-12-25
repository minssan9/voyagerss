import { parseProductInput } from './shop-catalog.service';

const valid = () => ({
  slug: 'pt6e-turboprop',
  status: 'PUBLISHED',
  name: { en: 'PT6E Turboprop' },
  variants: [
    { sku: 'PT6E-FILE', kind: 'FILE', name: { en: 'Files' }, prices: { USD: 4900 }, stock: 5 },
    { sku: 'PT6E-KIT', kind: 'KIT', name: { en: 'Files + kit' }, prices: { USD: 16900, KRW: 220000 }, stock: 12 },
  ],
});

describe('parseProductInput', () => {
  it('accepts a valid product and forces FILE stock to null', () => {
    const p = parseProductInput(valid());
    expect(p.variants[0].stock).toBeNull();
    expect(p.variants[1].stock).toBe(12);
  });

  it.each([
    ['slug', (b: any) => (b.slug = 'Bad Slug')],
    ['name without en', (b: any) => (b.name = { ko: '엔진' })],
    ['duplicate sku', (b: any) => (b.variants[1].sku = 'PT6E-FILE')],
    ['kind', (b: any) => (b.variants[0].kind = 'PART')],
    ['non-integer price', (b: any) => (b.variants[0].prices = { USD: 49.5 })],
    ['bad currency', (b: any) => (b.variants[0].prices = { usd: 100 })],
    ['negative stock', (b: any) => (b.variants[1].stock = -1)],
    ['javascript image url', (b: any) => (b.images = ['javascript:alert(1)'])],
    ['published without active variant', (b: any) => b.variants.forEach((v: any) => (v.active = false))],
  ])('rejects %s', (_label, mutate) => {
    const body: any = valid();
    mutate(body);
    expect(() => parseProductInput(body)).toThrow();
  });

  it('allows a draft without variants', () => {
    expect(parseProductInput({ ...valid(), status: 'DRAFT', variants: [] }).variants).toHaveLength(0);
  });
});
