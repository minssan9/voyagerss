import { Injectable } from '@nestjs/common';
import axios from 'axios';
import crypto, { createHmac, timingSafeEqual } from 'crypto';
import { configService } from '../../../config/config-service';
import { AIPR_SENSITIVE_KEYS, WORKSCHD_SENSITIVE_KEYS } from '../../../config/sensitive-keys';
import { verifyPaddleSignature } from '../../consulting/services/consulting-payment.service';
import { DEFAULT_CAM_BASE_URL, DEFAULT_JUDGE_BASE_URL } from '../../vision/vision.types';
import { EmailProvider } from './notification/EmailProvider';
import {
  findIntegration,
  integrationConfigured,
  integrationSource,
  INTEGRATION_DEFINITIONS,
  type IntegrationId,
} from './integration-registry';

export type { IntegrationId };

export interface IntegrationStatus {
  id: IntegrationId;
  configured: boolean;
  source: 'db' | 'env' | 'mixed';
}

export interface IntegrationTestResult {
  id: IntegrationId;
  ok: boolean;
  message: string;
  mode?: 'live' | 'local';
}

export interface IntegrationTestOptions {
  /** When true, SMTP may send a message and Slack may POST (default false). */
  notify?: boolean;
}

function sanitizeMessage(text: string): string {
  return text.replace(/https?:\/\/\S+/gi, '[url]').slice(0, 500);
}

function providerDetail(data: any): string {
  if (!data) return '';
  if (typeof data === 'string') return data.slice(0, 200);
  const detail =
    data.message ??
    data.errorMessage ??
    data.error_description ??
    data.error?.message ??
    data.errors?.[0]?.message ??
    data.error;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) return detail.filter((item) => typeof item === 'string').join('; ');
  return '';
}

function integrationErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const detail = providerDetail(err.response?.data) || err.message;
    return sanitizeMessage(`HTTP ${status ?? 'error'}: ${detail}`);
  }
  return sanitizeMessage((err as Error).message || 'Test failed');
}

function localGitHubWebhookCheck(secret: string): boolean {
  const raw = Buffer.from('{"integration":"test"}');
  const sig256 = `sha256=${createHmac('sha256', secret).update(raw).digest('hex')}`;
  const sigBuf = Buffer.from(sig256);
  const expBuf = Buffer.from(sig256);
  return sigBuf.length === expBuf.length && timingSafeEqual(sigBuf, expBuf);
}

@Injectable()
export class IntegrationTestService {
  private readonly email = new EmailProvider();

  list(): IntegrationStatus[] {
    return INTEGRATION_DEFINITIONS.map((def) => ({
      id: def.id,
      configured: integrationConfigured(def),
      source: integrationSource(def),
    }));
  }

  async test(id: string, actorEmail: string, options: IntegrationTestOptions = {}): Promise<IntegrationTestResult> {
    const result = await this.runTest(id, actorEmail, options);
    let message = result.message;
    for (const key of [...WORKSCHD_SENSITIVE_KEYS, ...AIPR_SENSITIVE_KEYS]) {
      const secret = configService.get(key);
      if (secret && secret.length >= 4) {
        message = message.split(secret).join('[redacted]');
        const encoded = encodeURIComponent(secret);
        if (encoded !== secret) message = message.split(encoded).join('[redacted]');
      }
    }
    return { ...result, message };
  }

  private async runTest(id: string, actorEmail: string, options: IntegrationTestOptions): Promise<IntegrationTestResult> {
    const known = findIntegration(id);
    if (!known) return { id: id as IntegrationId, ok: false, message: 'Unknown integration' };
    const isVision = known.id === 'vision_cam' || known.id === 'vision_judge';
    if (!isVision && !integrationConfigured(known)) {
      return { id: known.id, ok: false, message: 'Not configured' };
    }

    try {
      switch (known.id) {
        case 'smtp':
          return await this.testSmtp(options.notify, actorEmail);
        case 'dart':
          return await this.testDart();
        case 'telegram':
          return await this.testTelegram();
        case 'slack':
          return await this.testSlack(options.notify);
        case 'solapi':
          return await this.testSolapi();
        case 'google':
          return await this.testGoogleOAuth();
        case 'kakao':
          return await this.testKakaoOAuth();
        case 'linear':
          return await this.testLinear();
        case 'fred':
          return await this.testFred();
        case 'bok':
          return await this.testBok();
        case 'kis':
          return await this.testKis();
        case 'data_go_kr':
          return await this.testDataGoKr();
        case 'gemini':
          return await this.testGemini();
        case 'claude':
          return await this.testClaudeKey('claude', 'CLAUDE_API_KEY');
        case 'paddle':
          return await this.testPaddle();
        case 'github':
          return await this.testGithubBundle();
        case 'gitlab':
          return this.testGitlabLocal();
        case 'anthropic':
          return await this.testClaudeKey('anthropic', 'ANTHROPIC_API_KEY');
        case 's3':
          return await this.testS3();
        case 'vision_cam':
          return await this.testHttpBase('vision_cam', `${(configService.get('VISION_CAM_BASE_URL', '') || DEFAULT_CAM_BASE_URL).replace(/\/+$/, '')}/status`);
        case 'vision_judge':
          return await this.testHttpBase(
            'vision_judge',
            `${(configService.get('VISION_JUDGE_BASE_URL', '') || DEFAULT_JUDGE_BASE_URL).replace(/\/+$/, '')}/health`,
          );
        default:
          return { id: known.id, ok: false, message: 'Test not implemented' };
      }
    } catch (err) {
      return { id: known.id, ok: false, message: integrationErrorMessage(err) };
    }
  }

  private async testSmtp(notify: boolean | undefined, actorEmail: string): Promise<IntegrationTestResult> {
    const verified = await this.email.testConnection();
    if (!verified) return { id: 'smtp', ok: false, message: 'SMTP login failed' };
    if (notify && actorEmail) {
      const sent = await this.email.sendEmail({
        to: actorEmail,
        subject: '[Voyagerss] SMTP test',
        html: '<p>SMTP test from system admin.</p>',
        text: 'SMTP test from system admin.',
      });
      return sent
        ? { id: 'smtp', ok: true, message: 'SMTP login ok, test mail sent', mode: 'live' }
        : { id: 'smtp', ok: false, message: 'SMTP login ok, test mail failed', mode: 'live' };
    }
    return { id: 'smtp', ok: true, message: 'SMTP login ok (no mail sent)', mode: 'live' };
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
    return { id: 'dart', ok, message: ok ? 'OpenDART ok' : `OpenDART status ${status}`, mode: 'live' };
  }

  private async testTelegram(): Promise<IntegrationTestResult> {
    const token = configService.get('TELEGRAM_BOT_TOKEN', '')!;
    const res = await axios.get(`https://api.telegram.org/bot${token}/getMe`, { timeout: 8000 });
    const username = res.data?.result?.username;
    return username
      ? { id: 'telegram', ok: true, message: `Bot @${username}`, mode: 'live' }
      : { id: 'telegram', ok: false, message: 'Telegram getMe failed', mode: 'live' };
  }

  private async testSlack(notify?: boolean): Promise<IntegrationTestResult> {
    const url = configService.get('SLACK_WEBHOOK_URL', '')!;
    if (!/^https:\/\/hooks\.slack\.com\/services\//.test(url)) {
      return { id: 'slack', ok: false, message: 'Invalid Slack webhook URL pattern', mode: 'local' };
    }
    // 빈 본문은 메시지를 보내지 않고 웹훅의 유효성만 확인한다.
    const res = await axios.post(
      url,
      notify ? { text: 'Voyagerss system admin Slack test' } : {},
      { timeout: 8000, validateStatus: () => true },
    );
    const body = typeof res.data === 'string' ? res.data.trim() : '';
    const ok = notify
      ? res.status >= 200 && res.status < 300
      : res.status === 400 && ['no_text', 'missing_text_or_fallback', 'empty_text'].includes(body);
    return {
      id: 'slack',
      ok,
      message: ok
        ? notify ? 'Slack webhook ok' : 'Slack webhook ok (no message sent)'
        : `Slack webhook HTTP ${res.status}${body ? ': ' + sanitizeMessage(body) : ''}`,
      mode: 'live',
    };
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
    return { id: 'solapi', ok: true, message: 'Solapi auth ok', mode: 'live' };
  }

  private async testGoogleOAuth(): Promise<IntegrationTestResult> {
    const res = await axios.post(
      'https://oauth2.googleapis.com/token',
      new URLSearchParams({
        code: 'integration-test-invalid-code',
        client_id: configService.get('GOOGLE_CLIENT_ID', '')!,
        client_secret: configService.get('GOOGLE_CLIENT_SECRET', '')!,
        redirect_uri: configService.get('GOOGLE_REDIRECT_URI', '')!,
        grant_type: 'authorization_code',
      }),
      { timeout: 8000, validateStatus: () => true },
    );
    const err = res.data?.error;
    if (err === 'invalid_client') {
      return { id: 'google', ok: false, message: 'Google OAuth client rejected (invalid_client)', mode: 'live' };
    }
    const ok = err === 'invalid_grant' || err === 'bad_verification_code';
    return {
      id: 'google',
      ok,
      message: ok ? 'Google OAuth client credentials accepted' : `Google token error: ${String(err ?? res.status)}`,
      mode: 'live',
    };
  }

  private async testKakaoOAuth(): Promise<IntegrationTestResult> {
    const res = await axios.post(
      'https://kauth.kakao.com/oauth/token',
      new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: configService.get('KAKAO_REST_API_KEY', '')!,
        client_secret: configService.get('KAKAO_CLIENT_SECRET', '')!,
        redirect_uri: configService.get('KAKAO_REDIRECT_URI', '')!,
        code: 'integration-test-invalid-code',
      }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 8000, validateStatus: () => true },
    );
    const err = res.data?.error;
    const desc = String(res.data?.error_description ?? '');
    const ok = err === 'invalid_grant' || /authorization code/i.test(desc);
    return {
      id: 'kakao',
      ok,
      message: ok ? 'Kakao OAuth client credentials accepted' : `Kakao token error: ${String(err ?? res.status)}`,
      mode: 'live',
    };
  }

  private async testLinear(): Promise<IntegrationTestResult> {
    const apiKey = configService.get('LINEAR_API_KEY', '')!;
    const res = await axios.post(
      'https://api.linear.app/graphql',
      { query: '{ viewer { id } }' },
      { timeout: 8000, headers: { Authorization: apiKey, 'Content-Type': 'application/json' } },
    );
    return res.data?.data?.viewer?.id
      ? { id: 'linear', ok: true, message: 'Linear auth ok', mode: 'live' }
      : { id: 'linear', ok: false, message: 'Linear auth failed', mode: 'live' };
  }

  private async testHttpBase(id: IntegrationId, url: string): Promise<IntegrationTestResult> {
    const res = await axios.get(url, { timeout: 8000, validateStatus: () => true });
    const ok = res.status >= 200 && res.status < 400;
    return { id, ok, message: ok ? `HTTP ${res.status}` : `HTTP ${res.status}`, mode: 'live' };
  }

  private async testFred(): Promise<IntegrationTestResult> {
    const key = configService.get('FRED_API_KEY', '')!;
    const url = `https://api.stlouisfed.org/fred/series?series_id=GDP&api_key=${encodeURIComponent(key)}&file_type=json`;
    const res = await axios.get(url, { timeout: 10000 });
    const ok = Boolean(res.data?.seriess || res.data?.series);
    return { id: 'fred', ok, message: ok ? 'FRED ok' : 'FRED response unexpected', mode: 'live' };
  }

  private async testBok(): Promise<IntegrationTestResult> {
    const key = configService.get('BOK_API_KEY', '')!;
    const url = `https://ecos.bok.or.kr/api/StatisticTableList/${encodeURIComponent(key)}/json/kr/1/1/`;
    const res = await axios.get(url, { timeout: 10000, validateStatus: () => true });
    const ok = res.status === 200 && Boolean(res.data?.StatisticTableList);
    const code = res.data?.RESULT?.CODE;
    return { id: 'bok', ok, message: ok ? 'BOK ECOS ok' : `BOK ECOS ${code ?? 'HTTP ' + res.status}`, mode: 'live' };
  }

  private async testKis(): Promise<IntegrationTestResult> {
    const appkey = configService.get('KIS_API_KEY', '')!;
    const appsecret = configService.get('KIS_API_SECRET', '')!;
    const hosts = [
      { name: '실전', url: 'https://openapi.koreainvestment.com:9443/oauth2/tokenP' },
      { name: '모의', url: 'https://openapivts.koreainvestment.com:29443/oauth2/tokenP' },
    ];
    const errors: string[] = [];
    for (const host of hosts) {
      try {
        const res = await axios.post(
          host.url,
          { grant_type: 'client_credentials', appkey, appsecret },
          { timeout: 10000, validateStatus: () => true, headers: { 'Content-Type': 'application/json' } },
        );
        if (res.data?.access_token) {
          return { id: 'kis', ok: true, message: `KIS token ok (${host.name})`, mode: 'live' };
        }
        errors.push(`${host.name}: ${String(res.data?.error_code ?? res.data?.msg_cd ?? res.status)}`);
      } catch (err) {
        errors.push(`${host.name}: ${integrationErrorMessage(err)}`);
      }
    }
    return { id: 'kis', ok: false, message: `KIS auth failed (${errors.join('; ')})`, mode: 'live' };
  }

  private async testDataGoKr(): Promise<IntegrationTestResult> {
    const serviceKey = configService.get('DATA_GO_KR_SERVICE_KEY', '')!;
    const url =
      `https://apis.data.go.kr/1220000/nitemtrade/getNitemtradeList` +
      `?serviceKey=${encodeURIComponent(serviceKey)}` +
      '&strtYymm=202401&endYymm=202401&hsSgn=8542&cntyCd=US&numOfRows=1&pageNo=1&type=json';
    const res = await axios.get(url, { timeout: 15000, validateStatus: () => true });
    const body = res.data;
    const code = typeof body === 'string'
      ? body.match(/<resultCode>([^<]+)<\/resultCode>/)?.[1]
      : body?.response?.header?.resultCode;
    const ok = res.status === 200 && (code === '00' || code === '0' || code === 0);
    return {
      id: 'data_go_kr',
      ok,
      message: ok ? 'data.go.kr ok' : `data.go.kr ${code ? 'result ' + String(code) : 'HTTP ' + res.status}`,
      mode: 'live',
    };
  }

  private async testGemini(): Promise<IntegrationTestResult> {
    const key = configService.get('GEMINI_API_KEY', '')!;
    const res = await axios.get('https://generativelanguage.googleapis.com/v1beta/models', {
      timeout: 10000,
      params: { key },
      validateStatus: () => true,
    });
    const ok = res.status === 200 && res.data?.models;
    return { id: 'gemini', ok, message: ok ? 'Gemini API ok' : `Gemini HTTP ${res.status}${providerDetail(res.data) ? ': ' + sanitizeMessage(providerDetail(res.data)) : ''}`, mode: 'live' };
  }

  private async testClaudeKey(id: IntegrationId, envKey: string): Promise<IntegrationTestResult> {
    await axios.get('https://api.anthropic.com/v1/models?limit=1', {
      timeout: 8000,
      headers: {
        'x-api-key': configService.get(envKey, '')!,
        'anthropic-version': '2023-06-01',
      },
    });
    return { id, ok: true, message: 'Anthropic auth ok', mode: 'live' };
  }

  private async testPaddle(): Promise<IntegrationTestResult> {
    const parts: string[] = [];
    let allOk = true;
    const apiKey = configService.get('PADDLE_API_KEY', '');
    const env = configService.get('PADDLE_ENV', '') === 'production' ? 'production' : 'sandbox';
    const baseURL = env === 'production' ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com';
    if (apiKey?.trim()) {
      try {
        const res = await axios.get(`${baseURL}/event-types`, {
          timeout: 8000,
          headers: { Authorization: `Bearer ${apiKey}` },
          validateStatus: () => true,
        });
        const ok = res.status >= 200 && res.status < 300;
        parts.push(ok ? 'API key ok' : `API key HTTP ${res.status}`);
        allOk &&= ok;
      } catch (e) {
        parts.push(integrationErrorMessage(e));
        allOk = false;
      }
    }
    const webhookSecret = configService.get('PADDLE_WEBHOOK_SECRET', '');
    if (webhookSecret?.trim()) {
      const raw = '{"event_id":"integration-test"}';
      const ts = Math.floor(Date.now() / 1000);
      const h1 = createHmac('sha256', webhookSecret).update(`${ts}:${raw}`).digest('hex');
      const ok = verifyPaddleSignature(raw, `ts=${ts};h1=${h1}`, webhookSecret);
      parts.push(ok ? 'Webhook secret local verify ok' : 'Webhook secret local verify failed');
      allOk &&= ok;
    }
    const clientToken = configService.get('PADDLE_CLIENT_TOKEN', '');
    if (clientToken?.trim()) {
      const ok = /^prod_|^test_|^live_/.test(clientToken);
      parts.push(ok ? 'Client token format ok' : 'Client token format unexpected');
      allOk &&= ok;
    }
    return {
      id: 'paddle',
      ok: allOk && parts.length > 0,
      message: parts.join('; ') || 'No Paddle keys to test',
      mode: apiKey?.trim() ? 'live' : 'local',
    };
  }

  private async testGithubBundle(): Promise<IntegrationTestResult> {
    const parts: string[] = [];
    let allOk = true;
    const appId = configService.get('GITHUB_APP_ID', '')?.trim();
    const appKey = configService.get('GITHUB_APP_PRIVATE_KEY_BASE64', '')?.trim();
    if (appId || appKey) {
      try {
        const now = Math.floor(Date.now() / 1000);
        const encode = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
        const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
          iat: now - 60,
          exp: now + 540,
          iss: configService.get('GITHUB_APP_ID', ''),
        })}`;
        const privateKey = Buffer.from(configService.get('GITHUB_APP_PRIVATE_KEY_BASE64', '')!, 'base64').toString('utf8');
        const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url');
        await axios.get('https://api.github.com/app', {
          timeout: 8000,
          headers: { Authorization: `Bearer ${unsigned}.${signature}`, Accept: 'application/vnd.github+json' },
        });
        parts.push('GitHub App JWT ok');
      } catch (err) {
        parts.push(`GitHub App: ${integrationErrorMessage(err)}`);
        allOk = false;
      }
    }
    const clientId = configService.get('GITHUB_APP_CLIENT_ID', '');
    const clientSecret = configService.get('GITHUB_APP_CLIENT_SECRET', '');
    if (clientId?.trim() && clientSecret?.trim()) {
      const res = await axios.post(
        'https://github.com/login/oauth/access_token',
        new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code: 'integration-test-invalid',
        }),
        {
          headers: { Accept: 'application/json' },
          timeout: 8000,
          validateStatus: () => true,
        },
      );
      const oauthOk = res.data?.error === 'bad_verification_code';
      parts.push(oauthOk ? 'OAuth client ok' : `OAuth: ${String(res.data?.error ?? res.status)}`);
      allOk &&= oauthOk;
    }
    else if (clientId?.trim() || clientSecret?.trim()) {
      parts.push('GitHub OAuth requires both client ID and client secret');
      allOk = false;
    }
    const wh = configService.get('GITHUB_WEBHOOK_SECRET', '');
    if (wh?.trim()) {
      const ok = localGitHubWebhookCheck(wh);
      parts.push(ok ? 'Webhook secret local HMAC ok' : 'Webhook secret local failed');
      allOk &&= ok;
    }
    return {
      id: 'github',
      ok: allOk && parts.length > 0,
      message: parts.join('; '),
      mode: appId || appKey || clientId?.trim() ? 'live' : 'local',
    };
  }

  private testGitlabLocal(): IntegrationTestResult {
    const secret = configService.get('GITLAB_WEBHOOK_SECRET', '')!;
    const ok = Boolean(secret.trim()) && !/[\r\n]/.test(secret);
    return {
      id: 'gitlab',
      ok,
      message: ok ? 'GitLab webhook token format ok (actual match requires an incoming webhook)' : 'Invalid GitLab webhook token',
      mode: 'local',
    };
  }

  private async testS3(): Promise<IntegrationTestResult> {
    const endpoint = configService.get('S3_ENDPOINT', '')!.replace(/\/$/, '');
    const bucket = encodeURIComponent(configService.get('S3_BUCKET', '')!);
    const res = await axios.head(`${endpoint}/${bucket}`, {
      timeout: 8000,
      validateStatus: () => true,
    });
    const ok = res.status < 400 || res.status === 403 || res.status === 405;
    return { id: 's3', ok, message: `S3 bucket HTTP ${res.status}`, mode: 'live' };
  }
}