import { aiprConfigService } from './aipr-config-service';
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

describe('aiprConfigService', () => {
  beforeEach(() => {
    (ConfigService.getInstance() as any).cache.clear();
    (ConfigService.getInstance() as any)._initialized = false;
    jest.clearAllMocks();
    delete process.env.ANTHROPIC_API_KEY;
  });

  it('is the shared config service instance', () => {
    expect(aiprConfigService).toBe(ConfigService.getInstance());
  });

  it('should load AIPR keys from the shared DB cache', async () => {
    (commonPrisma.systemConfig.findMany as jest.Mock).mockResolvedValue([
      { key: 'ANTHROPIC_API_KEY', value: 'sk-test', isEncrypted: false },
    ]);

    await aiprConfigService.initialize();

    expect(aiprConfigService.get('ANTHROPIC_API_KEY')).toBe('sk-test');
  });

  it('should encrypt AIPR sensitive keys on set', async () => {
    delete process.env.ANTHROPIC_API_KEY;
    process.env.CONFIG_ENCRYPTION_KEY = 'test-encryption-key-32chars-min';
    (commonPrisma.systemConfig.upsert as jest.Mock).mockResolvedValue({});

    await aiprConfigService.set('ANTHROPIC_API_KEY', 'sk-test', {
      category: 'ai',
      updatedBy: 'test',
    });

    const upsertCall = (commonPrisma.systemConfig.upsert as jest.Mock).mock.calls[0][0];
    expect(upsertCall.create.isEncrypted).toBe(true);
    expect(aiprConfigService.get('ANTHROPIC_API_KEY')).toBe('sk-test');
  });
});