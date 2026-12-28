import { configService } from '../../../config/config-service';
import { IntegrationTestService } from './integration-test.service';

jest.mock('../../../config/config-service', () => ({
  configService: { get: jest.fn() },
}));

describe('IntegrationTestService', () => {
  const svc = new IntegrationTestService();

  beforeEach(() => {
    jest.clearAllMocks();
    (configService.get as jest.Mock).mockReturnValue('');
  });

  it('marks smtp configured only when host, user, and pass exist', () => {
    (configService.get as jest.Mock).mockImplementation((key: string) =>
      key.startsWith('SMTP_') && key !== 'SMTP_FROM' && key !== 'SMTP_PORT' ? 'x' : '',
    );
    const smtp = svc.list().find((item) => item.id === 'smtp');
    expect(smtp?.configured).toBe(true);
    expect(smtp?.source).toBe('db');
  });

  it('rejects unknown integration tests', async () => {
    await expect(svc.test('nope', 'a@b.c')).resolves.toEqual({
      id: 'nope',
      ok: false,
      message: 'Unknown integration',
    });
  });
});
