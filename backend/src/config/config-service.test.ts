import { ConfigService } from './config-service';

jest.mock('./prisma', () => ({
  commonPrisma: {
    systemConfig: {
      findMany: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

import { commonPrisma } from './prisma';

describe('ConfigService', () => {
  let service: ConfigService;

  beforeEach(() => {
    service = ConfigService.getInstance();
    (service as any).cache.clear();
    (service as any)._initialized = false;
    jest.clearAllMocks();
    delete process.env.TEST_CONFIG_KEY;
  });

  it('should prefer process.env over DB cache', async () => {
    process.env.TEST_CONFIG_KEY = 'from-env';
    (commonPrisma.systemConfig.findMany as jest.Mock).mockResolvedValue([
      { key: 'TEST_CONFIG_KEY', value: 'from-db', isEncrypted: false },
    ]);

    await service.initialize();

    expect(service.get('TEST_CONFIG_KEY')).toBe('from-env');
  });

  it('should fall back to DB cache when key is not in process.env', async () => {
    (commonPrisma.systemConfig.findMany as jest.Mock).mockResolvedValue([
      { key: 'TEST_CONFIG_KEY', value: 'from-db', isEncrypted: false },
    ]);

    await service.initialize();

    expect(service.get('TEST_CONFIG_KEY')).toBe('from-db');
  });

  it('should return default when key is missing everywhere', () => {
    expect(service.get('MISSING_KEY', 'fallback')).toBe('fallback');
  });

  it('should prefer DB cache over process.env for SMTP keys', async () => {
    process.env.SMTP_HOST = 'smtp.from-env.example';
    (commonPrisma.systemConfig.findMany as jest.Mock).mockResolvedValue([
      { key: 'SMTP_HOST', value: 'smtp.from-db.example', isEncrypted: false },
    ]);

    await service.initialize();

    expect(service.get('SMTP_HOST')).toBe('smtp.from-db.example');
    delete process.env.SMTP_HOST;
  });

  it('should prefer DB cache over process.env for Kakao notifications', async () => {
    process.env.WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED = 'true';
    (commonPrisma.systemConfig.findMany as jest.Mock).mockResolvedValue([
      { key: 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', value: 'false', isEncrypted: false },
    ]);

    await service.initialize();

    expect(service.get('WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED')).toBe('false');
    delete process.env.WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED;
  });

  it('should fall back to process.env for SMTP when DB value is empty', async () => {
    process.env.SMTP_HOST = 'smtp.from-env.example';
    (commonPrisma.systemConfig.findMany as jest.Mock).mockResolvedValue([
      { key: 'SMTP_HOST', value: '', isEncrypted: false },
    ]);

    await service.initialize();

    expect(service.get('SMTP_HOST')).toBe('smtp.from-env.example');
    delete process.env.SMTP_HOST;
  });

  it('should round-trip encrypted values', async () => {
    delete process.env.JWT_SECRET;
    process.env.CONFIG_ENCRYPTION_KEY = 'test-encryption-key-32chars-min';

    (commonPrisma.systemConfig.upsert as jest.Mock).mockResolvedValue({});
    await service.set('JWT_SECRET', 'super-secret', {
      category: 'jwt',
      updatedBy: 'test',
    });

    const upsertCall = (commonPrisma.systemConfig.upsert as jest.Mock).mock.calls[0][0];
    expect(upsertCall.create.isEncrypted).toBe(true);
    expect(upsertCall.create.value).not.toBe('super-secret');
    expect(service.get('JWT_SECRET')).toBe('super-secret');
  });
});