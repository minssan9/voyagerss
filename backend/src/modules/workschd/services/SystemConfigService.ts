import { Injectable } from '@nestjs/common';
import { commonPrisma as prisma } from '../../../config/prisma';
import { configService, ConfigSetOptions } from '../../../config/config-service';
import {
  allCatalogSeedEntries,
  catalogItemIsSecret,
  findCatalogEntry,
  getUnifiedCatalog,
} from '../../../config/integration-catalog';
import { AIPR_SENSITIVE_KEYS, WORKSCHD_SENSITIVE_KEYS } from '../../../config/sensitive-keys';

const HIDDEN_KEYS = new Set(['MFA_ENCRYPTION_KEY']);

export function publicConfigValue(key: string, value: string | undefined): string {
  if (key === 'SMTP_USER') return value ?? '';
  if (
    WORKSCHD_SENSITIVE_KEYS.has(key) ||
    AIPR_SENSITIVE_KEYS.has(key) ||
    key.startsWith('JWT_') ||
    HIDDEN_KEYS.has(key)
  ) {
    return value ? '********' : '';
  }
  return value ?? '';
}

export interface ConfigListItem {
  key: string;
  isEncrypted: boolean;
  description?: string | null;
  category: string;
  updatedBy?: string | null;
  updatedAt: Date;
  createdAt: Date;
}

export interface ConfigDetailItem extends ConfigListItem {
  value: string;
  secretConfigured?: boolean;
}

export interface ConfigBatchValueItem {
  key: string;
  value: string;
  secretConfigured: boolean;
}

export interface ConfigCatalogItem {
  key: string;
  category: string;
  description: string | null;
  isSecret: boolean;
}

@Injectable()
export class SystemConfigService {
  async listConfigs(category?: string): Promise<ConfigListItem[]> {
    const rows = await prisma.systemConfig.findMany({
      where: category ? { category } : undefined,
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    });

    return rows.map((r) => ({
      key: r.key,
      isEncrypted: r.isEncrypted,
      description: r.description,
      category: r.category,
      updatedBy: r.updatedBy,
      updatedAt: r.updatedAt,
      createdAt: r.createdAt,
    }));
  }

  async getConfig(key: string): Promise<ConfigDetailItem | null> {
    const row = await prisma.systemConfig.findUnique({ where: { key } });
    const value = configService.get(key);
    if (!row && value === undefined) return null;

    const seed = findCatalogEntry(key);
    const now = new Date();

    const isSecret =
      row?.isEncrypted ?? (WORKSCHD_SENSITIVE_KEYS.has(key) || AIPR_SENSITIVE_KEYS.has(key));
    return {
      key,
      value: row?.category === 'custom' && row.isEncrypted ? (value ? '********' : '') : publicConfigValue(key, value),
      secretConfigured: isSecret && Boolean(value?.trim()),
      isEncrypted: isSecret,
      description: row?.description ?? seed?.description ?? null,
      category: row?.category ?? seed?.category ?? 'general',
      updatedBy: row?.updatedBy ?? null,
      updatedAt: row?.updatedAt ?? now,
      createdAt: row?.createdAt ?? now,
    };
  }

  async getBatchValues(keys: string[]): Promise<ConfigBatchValueItem[]> {
    return keys.map((key) => {
      const raw = configService.get(key);
      const isSecret = catalogItemIsSecret(key);
      return {
        key,
        value: publicConfigValue(key, raw),
        secretConfigured: isSecret && Boolean(raw?.trim()),
      };
    });
  }

  async upsertConfig(
    key: string,
    value: string,
    options: ConfigSetOptions,
    updatedBy: string
  ): Promise<void> {
    await configService.set(key, value, { ...options, updatedBy });
  }

  async deleteConfig(key: string): Promise<void> {
    await configService.delete(key);
  }

  async reloadAll(): Promise<void> {
    await configService.reload();
  }

  async getCategories(): Promise<string[]> {
    const rows = await prisma.systemConfig.findMany({
      select: { category: true },
      distinct: ['category'],
      orderBy: { category: 'asc' },
    });
    return rows.map((r) => r.category);
  }

  getCatalog(categories?: string[]): ConfigCatalogItem[] {
    return getUnifiedCatalog(categories);
  }

  async ensureCatalogKeys(categories: string[], updatedBy: string, onlyKeys?: string[]): Promise<number> {
    const catSet = new Set(categories.map((c) => c.trim()).filter(Boolean));
    const allow = onlyKeys ? new Set(onlyKeys) : null;
    let created = 0;
    for (const entry of allCatalogSeedEntries()) {
      if (HIDDEN_KEYS.has(entry.key) || entry.key === 'JWT_SECRET' || entry.key === 'JWT_ACCESS_SECRET' || entry.key === 'JWT_REFRESH_SECRET') continue;
      if (catSet.size > 0 && !catSet.has(entry.category)) continue;
      if (allow && !allow.has(entry.key)) continue;
      const existing = await prisma.systemConfig.findUnique({ where: { key: entry.key } });
      if (existing) continue;
      const defaultValue = entry.key === 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED' ? 'false' : '';
      await configService.set(entry.key, defaultValue, {
        description: entry.description,
        category: entry.category,
        updatedBy,
        isEncrypted: catalogItemIsSecret(entry.key),
      });
      created += 1;
    }
    return created;
  }

  async getPublicFrontendConfig(): Promise<Record<string, string>> {
    return Object.fromEntries(
      allCatalogSeedEntries().filter((entry) => entry.category === 'frontend').map((entry) => [
        entry.key,
        configService.get(entry.key) ?? '',
      ])
    );
  }
}
