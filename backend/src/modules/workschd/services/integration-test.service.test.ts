import axios from 'axios';
import { configService } from '../../../config/config-service';
import { IntegrationTestService } from './integration-test.service';
import { verifyPaddleSignature } from '../../consulting/services/consulting-payment.service';

jest.mock('../../../config/config-service', () => ({
  configService: { get: jest.fn(), hasStoredValue: jest.fn().mockReturnValue(false) },
}));

jest.mock('axios');
jest.mock('./notification/EmailProvider', () => ({
  EmailProvider: jest.fn().mockImplementation(() => ({
    testConnection: jest.fn().mockResolvedValue(true),
    sendEmail: jest.fn().mockResolvedValue(true),
  })),
}));

const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('IntegrationTestService', () => {
  const svc = new IntegrationTestService();

  beforeEach(() => {
    jest.clearAllMocks();
    (configService.get as jest.Mock).mockReturnValue('');
    mockedAxios.get.mockReset();
    mockedAxios.post.mockReset();
    mockedAxios.head.mockReset();
  });

  it('marks smtp configured only when host, user, and pass exist', () => {
    (configService.get as jest.Mock).mockImplementation((key: string) =>
      ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].includes(key) ? 'x' : '',
    );
    const smtp = svc.list().find((item) => item.id === 'smtp');
    expect(smtp?.configured).toBe(true);
  });

  it('rejects unknown integration tests', async () => {
    await expect(svc.test('nope', 'a@b.c')).resolves.toEqual({
      id: 'nope',
      ok: false,
      message: 'Unknown integration',
    });
  });

  it('checks slack webhook without sending a message', async () => {
    (configService.get as jest.Mock).mockImplementation((key: string) =>
      key === 'SLACK_WEBHOOK_URL' ? 'https://hooks.slack.com/services/T/B/X' : '',
    );
    mockedAxios.post.mockResolvedValue({ status: 400, data: 'no_text' });
    const res = await svc.test('slack', 'a@b.c');
    expect(res.ok).toBe(true);
    expect(res.mode).toBe('live');
    expect(mockedAxios.post).toHaveBeenCalledWith(
      'https://hooks.slack.com/services/T/B/X',
      {},
      expect.anything(),
    );

    mockedAxios.post.mockResolvedValue({ status: 404, data: 'no_service' });
    expect((await svc.test('slack', 'a@b.c')).ok).toBe(false);
  });

  it('reports provider errors returned with HTTP 200', async () => {
    (configService.get as jest.Mock).mockImplementation((key: string) =>
      ['BOK_API_KEY', 'DATA_GO_KR_SERVICE_KEY'].includes(key) ? 'test-key' : '',
    );
    mockedAxios.get.mockResolvedValue({ status: 200, data: { RESULT: { CODE: 'INFO-100' } } });
    expect((await svc.test('bok', 'a@b.c')).ok).toBe(false);
    mockedAxios.get.mockResolvedValue({
      status: 200,
      data: { response: { header: { resultCode: '30', resultMsg: 'SERVICE KEY IS NOT REGISTERED' } } },
    });
    expect((await svc.test('data_go_kr', 'a@b.c')).ok).toBe(false);
  });

  it('tries the live KIS server before the virtual server', async () => {
    (configService.get as jest.Mock).mockImplementation((key: string) => (key.startsWith('KIS_') ? 'test-key' : ''));
    mockedAxios.post
      .mockResolvedValueOnce({ status: 403, data: { error_code: 'EGW00103' } })
      .mockResolvedValueOnce({ status: 200, data: { access_token: 'token' } });
    const res = await svc.test('kis', 'a@b.c');
    expect(res.ok).toBe(true);
    expect(mockedAxios.post.mock.calls[0][0]).toContain('openapi.koreainvestment.com');
  });

  it('accepts google oauth client on invalid_grant', async () => {
    (configService.get as jest.Mock).mockImplementation((key: string) =>
      key.startsWith('GOOGLE_') ? 'x' : '',
    );
    mockedAxios.post.mockResolvedValue({ data: { error: 'invalid_grant' }, status: 400 });
    const res = await svc.test('google', 'a@b.c');
    expect(res.ok).toBe(true);
    expect(res.mode).toBe('live');
  });

  it('verifies paddle webhook secret locally', async () => {
    (configService.get as jest.Mock).mockImplementation((key: string) => {
      if (key === 'PADDLE_API_KEY' || key === 'PADDLE_CLIENT_TOKEN') return 'test_token';
      if (key === 'PADDLE_WEBHOOK_SECRET') return 'whsec_test';
      if (key === 'PADDLE_ENV') return 'sandbox';
      return '';
    });
    mockedAxios.get.mockResolvedValue({ status: 200, data: { data: [] } });
    const res = await svc.test('paddle', 'a@b.c');
    expect(res.ok).toBe(true);
    expect(res.message).toContain('Webhook secret local verify ok');
  });

  it('sanitizes axios errors without urls', async () => {
    (configService.get as jest.Mock).mockImplementation((key: string) => (key === 'GEMINI_API_KEY' ? 'bad' : ''));
    const err = Object.assign(new Error('fail'), {
      isAxiosError: true,
      response: { status: 401, data: { message: 'bad key at https://secret.example/x' } },
    });
    (mockedAxios.isAxiosError as unknown as jest.Mock) = jest.fn().mockReturnValue(true);
    mockedAxios.get.mockRejectedValue(err);
    const res = await svc.test('gemini', 'a@b.c');
    expect(res.ok).toBe(false);
    expect(res.message).not.toContain('https://');
  });
});

describe('verifyPaddleSignature', () => {
  it('round-trips paddle webhook signing', () => {
    const secret = 's';
    const raw = '{"a":1}';
    const ts = 1_700_000_000;
    const h1 = require('crypto').createHmac('sha256', secret).update(`${ts}:${raw}`).digest('hex');
    expect(verifyPaddleSignature(raw, `ts=${ts};h1=${h1}`, secret, ts)).toBe(true);
  });
});