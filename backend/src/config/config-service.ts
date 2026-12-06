import { commonPrisma } from './prisma';
import { BaseDbConfigService, ConfigRow } from './base-db-config-service';
import { AIPR_SENSITIVE_KEYS, WORKSCHD_SENSITIVE_KEYS } from './sensitive-keys';

const ALL_SENSITIVE_KEYS = new Set([...WORKSCHD_SENSITIVE_KEYS, ...AIPR_SENSITIVE_KEYS]);

export interface ConfigSetOptions {
  isEncrypted?: boolean;
  description?: string;
  category?: string;
  updatedBy?: string;
}

export class ConfigService extends BaseDbConfigService {
  private static instance: ConfigService;

  protected readonly serviceName = 'ConfigService';
  protected readonly sensitiveKeys = ALL_SENSITIVE_KEYS;

  private constructor() {
    super();
  }

  static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }

  protected async loadRows(): Promise<ConfigRow[]> {
    const rows = await commonPrisma.systemConfig.findMany();
    return rows.map((row) => ({
      key: row.key,
      value: row.value,
      isEncrypted: row.isEncrypted,
    }));
  }

  protected async persistRow(
    key: string,
    storedValue: string,
    options: ConfigSetOptions & { isEncrypted: boolean }
  ): Promise<void> {
    await commonPrisma.systemConfig.upsert({
      where: { key },
      create: {
        key,
        value: storedValue,
        isEncrypted: options.isEncrypted,
        description: options.description,
        category: options.category ?? 'general',
        updatedBy: options.updatedBy,
      },
      update: {
        value: storedValue,
        isEncrypted: options.isEncrypted,
        description: options.description,
        category: options.category,
        updatedBy: options.updatedBy,
      },
    });
  }

  protected async deleteRow(key: string): Promise<void> {
    await commonPrisma.systemConfig.delete({ where: { key } });
  }

  async delete(key: string): Promise<void> {
    await this.deleteRow(key);
    this.removeFromCache(key);
  }
}

export const configService = ConfigService.getInstance();
