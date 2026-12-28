import { Injectable } from '@nestjs/common';
import axios from 'axios';
import crypto from 'crypto';
import { configService } from '../../../config/config-service';
import { EmailProvider } from './notification/EmailProvider';

export type IntegrationId =
  | 'smtp'
  | 'dart'
  | 'telegram'
  | 'slack'
  | 'solapi'
  | 'google'
  | 'kakao'
  | 'linear'
  | 'fred'
  | 'bok'
  | 'kis'
  | 'data_go_kr'
  | 'gemini'
  | 'claude'
  | 'paddle';

export interface IntegrationStatus {
  id: IntegrationId;
  configured: boolean;
  source: 'db' | 'env' | 'mixed';
}

export interface IntegrationTestResult {
  id: IntegrationId;
  ok: boolean;
  message: string;
}

const INTEGRATIONS: { id: IntegrationId; keys: string[]; source: IntegrationStatus['source'] }[] = [
  { id: 'smtp', keys: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'], source: 'db' },
  { id: 'dart', keys: ['DART_API_KEY'], source: 'env' },
  { id: 'telegram', keys: ['TELEGRAM_BOT_TOKEN'], source: 'env' },
  { id: 'slack', keys: ['SLACK_WEBHOOK_URL'], source: 'env' },
  { id: 'solapi', keys: ['SOLAPI_API_KEY', 'SOLAPI_API_SECRET'], source: 'env' },
  { id: 'google', keys: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'], source: 'env' },
  { id: 'kakao', keys: ['KAKAO_REST_API_KEY', 'KAKAO_CLIENT_SECRET'], source: 'env' },
  { id: 'linear', keys: ['LINEAR_API_KEY'], source: 'env' },
  { id: 'fred', keys: ['FRED_API_KEY'], source: 'env' },
  { id: 'bok', keys: ['BOK_API_KEY'], source: 'env' },
  { id: 'kis', keys: ['KIS_API_KEY', 'KIS_API_SECRET'], source: 'env' },
  { id: 'data_go_kr', keys: ['DATA_GO_KR_SERVICE_KEY'], source: 'env' },
  { id: 'gemini', keys: ['GEMINI_API_KEY'], source: 'env' },
  { id: 'claude', keys: ['CLAUDE_API_KEY'], source: 'env' },
  { id: 'paddle', keys: ['PADDLE_API_KEY', 'PADDLE_CLIENT_TOKEN'], source: 'env' },
];

function present(key: string): boolean {
  return Boolean(configService.get(key, '')?.trim());
}

@Injectable()
export class IntegrationTestService {
  private readonly email = new EmailProvider();

  list(): IntegrationStatus[] {
    return INTEGRATIONS.map((item) => ({
      id: item.id,
      configured: item.keys.every(present),
      source: item.source,
    }));
  }

  async test(id: string, actorEmail: string): Promise<IntegrationTestResult> {
    const known = INTEGRATIONS.find((item) => item.id === id);
    if (!known) return { id: id as IntegrationId, ok: false, message: 'Unknown integration' };
    if (!known.keys.every(present) && id !== 'smtp') {
      return { id: known.id, ok: false, message: 'Not configured' };
    }

    try {
      switch (known.id) {
        case 'smtp':
          return await this.testSmtp(actorEmail);
        case 'dart':
          return await this.testDart();
        case 'telegram':
          return await this.testTelegram();
        case 'slack':
          return await this.testSlack();
        case 'solapi':
          return await this.testSolapi();
        case 'linear':
          return await this.testLinear();
        case 'fred':
          return await this.testFred();
        default:
          return { id: known.id, ok: true, message: 'Configured' };
      }
    } catch (err) {
      return { id: known.id, ok: false, message: (err as Error).message || 'Test failed' };
    }
  }

  private async testSmtp(actorEmail: string): Promise<IntegrationTestResult> {
    const verified = await this.email.testConnection();
    if (!verified) return { id: 'smtp', ok: false, message: 'SMTP login failed' };
    if (!actorEmail) return { id: 'smtp', ok: true, message: 'SMTP login ok' };
    const sent = await this.email.sendEmail({
      to: actorEmail,
      subject: '[Voyagerss] SMTP test',
      html: '<p>SMTP test from system admin.</p>',
      text: 'SMTP test from system admin.',
    });
    return sent
      ? { id: 'smtp', ok: true, message: `SMTP login ok, test mail sent to ${actorEmail}` }
      : { id: 'smtp', ok: false, message: 'SMTP login ok, test mail failed' };
  }

  private async testDart(): Promise<IntegrationTestResult> {
    const key = configService.get('DART_API_KEY', '')!;
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const url =
      `https://opendart.fss.or.kr/api/list.json?crtfc_key=${encodeURIComponent(key)}` +
      `&bgn_de=${today}&end_de=${today}&page_count=1&page_no=1`;
    const res = await axios.get(url, { timeout: 10000 });
    const status = String(res.data?.status ?? '');
    const ok = status === '000' || status === '013';
    return { id: 'dart', ok, message: ok ? 'OpenDART ok' : `OpenDART status ${status}` };
  }

  private async testTelegram(): Promise<IntegrationTestResult> {
    const token = configService.get('TELEGRAM_BOT_TOKEN', '')!;
    const res = await axios.get(`https://api.telegram.org/bot${token}/getMe`, { timeout: 8000 });
    const username = res.data?.result?.username;
    return username
      ? { id: 'telegram', ok: true, message: `Bot @${username}` }
      : { id: 'telegram', ok: false, message: 'Telegram getMe failed' };
  }

  private async testSlack(): Promise<IntegrationTestResult> {
    const url = configService.get('SLACK_WEBHOOK_URL', '')!;
    await axios.post(url, { text: 'Voyagerss system admin Slack test' }, { timeout: 8000 });
    return { id: 'slack', ok: true, message: 'Slack webhook ok' };
  }

  private async testSolapi(): Promise<IntegrationTestResult> {
    const apiKey = configService.get('SOLAPI_API_KEY', '')!;
    const apiSecret = configService.get('SOLAPI_API_SECRET', '')!;
    const timestamp = Date.now().toString();
    const salt = crypto.randomBytes(16).toString('hex');
    const signature = crypto.createHmac('sha256', apiSecret).update(timestamp + salt).digest('hex');
    await axios.get('https://api.solapi.com/cash/v1/balance', {
      timeout: 8000,
      headers: { Authorization: `HMAC-SHA256 apiKey=${apiKey}, date=${timestamp}, salt=${salt}, signature=${signature}` },
    });
    return { id: 'solapi', ok: true, message: 'Solapi auth ok' };
  }

  private async testLinear(): Promise<IntegrationTestResult> {
    const apiKey = configService.get('LINEAR_API_KEY', '')!;
    const res = await axios.post(
      'https://api.linear.app/graphql',
      { query: '{ viewer { id } }' },
      { timeout: 8000, headers: { Authorization: apiKey, 'Content-Type': 'application/json' } },
    );
    return res.data?.data?.viewer?.id
      ? { id: 'linear', ok: true, message: 'Linear auth ok' }
      : { id: 'linear', ok: false, message: 'Linear auth failed' };
  }

  private async testFred(): Promise<IntegrationTestResult> {
    const key = configService.get('FRED_API_KEY', '')!;
    const url =
      `https://api.stlouisfed.org/fred/series?series_id=GDP&api_key=${encodeURIComponent(key)}&file_type=json`;
    const res = await axios.get(url, { timeout: 10000 });
    return res.data?.seriess || res.data?.series
      ? { id: 'fred', ok: true, message: 'FRED ok' }
      : { id: 'fred', ok: false, message: 'FRED response unexpected' };
  }
}
