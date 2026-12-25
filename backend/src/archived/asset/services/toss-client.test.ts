import { TossClient } from './toss-client';

jest.mock('../../../config/config-service', () => ({ configService: { get: () => undefined } }));

const json = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) }) as Response;

describe('TossClient with user token', () => {
  it('uses the given token and never hits the token endpoint', async () => {
    const fetchFn = jest.fn(async () => json(200, { result: [] }));
    await new TossClient(fetchFn as any, 'user-tok').getAccounts();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as any[];
    expect(url).toMatch(/\/api\/v1\/accounts$/);
    expect(init.headers.Authorization).toBe('Bearer user-tok');
  });

  it('does not retry or fall back to server keys on 401', async () => {
    const fetchFn = jest.fn(async () => json(401, { error: { code: 'UNAUTHORIZED', message: 'expired' } }));
    await expect(new TossClient(fetchFn as any, 'user-tok').getAccounts()).rejects.toThrow('401');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
