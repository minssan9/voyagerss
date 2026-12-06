import axios from 'axios';
import { configService } from './config-service';
import { commonPrisma } from './prisma';

type Override = { country: string; currency: string; amount: number };
type PriceRow = {
  productName: string;
  billingPeriod: string;
  unit: string;
  currency: string;
  amount: number;
  priceOverrides: unknown;
  trialDays: number | null;
};

const INTERVAL: Record<string, string> = { MONTH: 'month', YEAR: 'year' };

/** product_price 행 → Paddle POST /prices 본문 (금액은 최소 단위 문자열) */
export function toPaddlePrice(row: PriceRow, productId: string) {
  const interval = INTERVAL[row.billingPeriod];
  if (!interval && row.billingPeriod !== 'ONE_TIME') throw new Error(`unknown billing_period ${row.billingPeriod}`);
  const overrides = (Array.isArray(row.priceOverrides) ? row.priceOverrides : []) as Override[];
  return {
    product_id: productId,
    name: `${row.productName} (${row.billingPeriod})`,
    description: `${row.productName} — ${row.billingPeriod}${row.unit === 'HOUR' ? ', quantity = hours' : ''}`,
    unit_price: { amount: String(row.amount), currency_code: row.currency },
    unit_price_overrides: overrides.map((o) => ({
      country_codes: [o.country],
      unit_price: { amount: String(o.amount), currency_code: o.currency },
    })),
    ...(interval ? { billing_cycle: { interval, frequency: 1 } } : {}),
    ...(interval && row.trialDays ? { trial_period: { interval: 'day', frequency: row.trialDays } } : {}),
    ...(row.unit === 'HOUR' ? { quantity: { minimum: 1, maximum: 100 } } : {}),
  };
}

/** paddle_price_id 가 비어 있는 활성 가격을 Paddle 에 등록하고 ID 를 product_price 에 기록 */
export async function seedPaddleCatalog() {
  await configService.initialize();
  const apiKey = configService.getRequired('PADDLE_API_KEY');
  const env = configService.getRequired('PADDLE_ENV');
  const paddle = axios.create({
    baseURL: env === 'production' ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com',
    timeout: 15_000,
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  const post = async (path: string, body: object) => {
    try {
      return (await paddle.post(path, body)).data.data;
    } catch (err: any) {
      throw new Error(`${path}: ${JSON.stringify(err.response?.data?.error ?? err.message)}`);
    }
  };

  const rows = await commonPrisma.productPrice.findMany({
    where: { active: true, paddlePriceId: null },
    orderBy: [{ module: 'asc' }, { sortOrder: 'asc' }],
  });
  console.log(`[seed-paddle-catalog] env=${env}, pending=${rows.length}`);

  for (const row of rows) {
    // 같은 상품의 다른 기간 가격이 이미 등록됐으면 그 Paddle 상품을 재사용
    const sibling = await commonPrisma.productPrice.findFirst({
      where: { module: row.module, productCode: row.productCode, paddleProductId: { not: null } },
    });
    const productId = sibling?.paddleProductId
      ?? (await post('/products', { name: row.productName, tax_category: 'standard', custom_data: { module: row.module, code: row.productCode } })).id;
    const price = await post('/prices', toPaddlePrice(row, productId));
    console.log(`  ${row.module}/${row.productCode}/${row.billingPeriod}: product=${productId} price=${price.id}`);
    try {
      await commonPrisma.productPrice.update({ where: { id: row.id }, data: { paddleProductId: productId, paddlePriceId: price.id } });
    } catch (err: any) {
      // Paddle 객체는 이미 생성됨 — 재실행 시 중복되므로 수동 저장 안내만 남긴다
      console.error(`    DB 저장 실패: product_price.id=${row.id} 에 ${productId} / ${price.id} 를 직접 기록하세요 (${err.message ?? err})`);
    }
  }
}

if (require.main === module) {
  seedPaddleCatalog()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed-paddle-catalog] Failed:', err.message ?? err);
      process.exit(1);
    });
}
