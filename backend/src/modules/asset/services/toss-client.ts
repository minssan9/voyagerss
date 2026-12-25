import { configService } from '../../../config/config-service';

const BASE_URL = 'https://openapi.tossinvest.com';

export type Money = { krw: string; usd: string | null };

export interface TossAccount {
  accountNo: string;
  accountSeq: number;
  accountType: string;
}

export interface TossHoldingItem {
  symbol: string;
  name: string;
  marketCountry: 'KR' | 'US';
  currency: 'KRW' | 'USD';
  quantity: string;
  lastPrice: string;
  averagePurchasePrice: string;
  marketValue: { purchaseAmount: string; amount: string; amountAfterCost: string };
  profitLoss: { amount: string; amountAfterCost: string; rate: string; rateAfterCost: string };
  dailyProfitLoss: { amount: string; rate: string };
}

export interface TossHoldings {
  totalPurchaseAmount: Money;
  marketValue: { amount: Money; amountAfterCost: Money };
  profitLoss: { amount: Money; rate: string };
  dailyProfitLoss: { amount: Money; rate: string };
  items: TossHoldingItem[];
}

export async function issueToken(clientId: string, clientSecret: string, fetchFn: typeof fetch = fetch) {
  const res = await fetchFn(`${BASE_URL}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret }),
  });
  if (!res.ok) throw new Error(`Toss token failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as { access_token: string; expires_in: number };
}

/** 토스증권 Open API 읽기 전용 클라이언트. 주문 API 는 의도적으로 제외. userToken 이 있으면 서버 설정 키 대신 그 토큰만 사용 */
export class TossClient {
  private token: string | null = null;
  private tokenExpiresAt = 0;

  constructor(
    private readonly fetchFn: typeof fetch = fetch,
    private readonly userToken?: string,
  ) {}

  // client 당 유효 토큰은 1개뿐 — 재발급하면 이전 토큰이 폐기되므로 만료 전까지 재사용
  private async getToken(force = false): Promise<string> {
    if (this.userToken) return this.userToken;
    if (!force && this.token && Date.now() < this.tokenExpiresAt) return this.token;
    const clientId = configService.get('TOSS_CLIENT_ID');
    const clientSecret = configService.get('TOSS_CLIENT_SECRET');
    if (!clientId || !clientSecret) throw new Error('TOSS_CLIENT_ID / TOSS_CLIENT_SECRET not configured');

    const body = await issueToken(clientId, clientSecret, this.fetchFn);
    this.token = body.access_token;
    this.tokenExpiresAt = Date.now() + (body.expires_in - 60) * 1000;
    return this.token;
  }

  private async get<T>(path: string, accountSeq?: number, retried = false): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${await this.getToken(retried)}` };
    if (accountSeq !== undefined) headers['X-Tossinvest-Account'] = String(accountSeq);
    const res = await this.fetchFn(`${BASE_URL}${path}`, { headers });
    if (res.status === 401 && !retried && !this.userToken) return this.get<T>(path, accountSeq, true);
    const body = (await res.json().catch(() => ({}))) as { result?: T; error?: { code: string; message: string } };
    if (!res.ok || body.result === undefined) {
      throw new Error(`Toss ${path} failed: ${res.status} ${body.error?.code ?? ''} ${body.error?.message ?? ''}`.trim());
    }
    return body.result;
  }

  getAccounts() {
    return this.get<TossAccount[]>('/api/v1/accounts');
  }

  getHoldings(accountSeq: number) {
    return this.get<TossHoldings>('/api/v1/holdings', accountSeq);
  }

  getBuyingPower(accountSeq: number, currency: 'KRW' | 'USD') {
    return this.get<{ currency: string; cashBuyingPower: string }>(`/api/v1/buying-power?currency=${currency}`, accountSeq);
  }

  async getUsdKrw(): Promise<number> {
    const r = await this.get<{ midRate: string }>('/api/v1/exchange-rate?baseCurrency=USD&quoteCurrency=KRW');
    return Number(r.midRate);
  }
}
