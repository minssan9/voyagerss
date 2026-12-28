import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { commonPrisma } from '../../config/prisma';
import { configService } from '../../config/config-service';
import { AIPR_SENSITIVE_KEYS, WORKSCHD_SENSITIVE_KEYS } from '../../config/sensitive-keys';
import { publicConfigValue, SystemConfigService } from '../workschd/services/SystemConfigService';
import { configScope, isHiddenConfigKey } from '../workschd/services/config-scope';

const CUSTOM_CATEGORY = 'custom';
const MASK = '********';
const SECRET_NAME = /SECRET|TOKEN|PASS|KEY|CREDENTIAL|PRIVATE|AUTH|DSN|DATABASE_URL|WEBHOOK/;

export class UpdateAdminConfigDto {
  @IsOptional() @IsString() value?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}

export class CreateAdminConfigDto extends UpdateAdminConfigDto {
  @Matches(/^[A-Z][A-Z0-9_]{1,99}$/) key: string;
  @IsOptional() @IsBoolean() isSecret?: boolean;
}

@Injectable()
export class AdminConfigService {
  constructor(private readonly config: SystemConfigService) {}

  async list() {
    const rows = await commonPrisma.systemConfig.findMany({ orderBy: [{ category: 'asc' }, { key: 'asc' }] });
    return rows
      .filter((row) => this.managed(row.key, row.category))
      .map((row) => {
        const isSecret = this.isSecret(row.key, row.isEncrypted);
        const value = configService.get(row.key) ?? '';
        return {
          key: row.key,
          category: row.category,
          description: row.description,
          isSecret,
          value: isSecret ? (value ? MASK : '') : publicConfigValue(row.key, value),
          updatedBy: row.updatedBy,
          updatedAt: row.updatedAt,
        };
      });
  }

  async create(dto: CreateAdminConfigDto, updatedBy: string) {
    const { key } = dto;
    const catalog = this.catalogItem(key);
    if (
      isHiddenConfigKey(key) ||
      key.startsWith('JWT_') ||
      (!catalog && (process.env[key] !== undefined || configScope(key, CUSTOM_CATEGORY) !== 'platform'))
    ) {
      throw new BadRequestException('This key cannot be created here');
    }
    if (await commonPrisma.systemConfig.findUnique({ where: { key } })) {
      throw new ConflictException('Config key already exists');
    }
    await this.config.upsertConfig(
      key,
      dto.value ?? '',
      {
        isEncrypted: catalog ? catalog.isSecret : this.isSecret(key, Boolean(dto.isSecret)),
        description: dto.description ?? catalog?.description ?? undefined,
        category: catalog?.category ?? CUSTOM_CATEGORY,
      },
      updatedBy,
    );
  }

  async update(key: string, dto: UpdateAdminConfigDto, updatedBy: string) {
    const row = await this.find(key);
    const isSecret = this.isSecret(key, row.isEncrypted);
    const keep = dto.value === undefined || (isSecret && (!dto.value.trim() || dto.value === MASK));
    if (keep) {
      await commonPrisma.systemConfig.update({ where: { key }, data: { description: dto.description, updatedBy } });
      return;
    }
    await this.config.upsertConfig(
      key,
      dto.value!,
      { isEncrypted: isSecret, description: dto.description, category: row.category },
      updatedBy,
    );
  }

  async remove(key: string) {
    await this.find(key);
    await this.config.deleteConfig(key);
  }

  private async find(key: string) {
    const row = await commonPrisma.systemConfig.findUnique({ where: { key } });
    if (!row || !this.managed(key, row.category)) throw new NotFoundException('Config key not found');
    return row;
  }

  private catalogItem(key: string) {
    return this.config.getCatalog().find((item) => item.key === key);
  }

  private managed(key: string, category: string) {
    return !isHiddenConfigKey(key) && (category === CUSTOM_CATEGORY || Boolean(this.catalogItem(key)));
  }

  private isSecret(key: string, encrypted: boolean) {
    if (key === 'SMTP_USER') return false;
    if (encrypted || WORKSCHD_SENSITIVE_KEYS.has(key) || AIPR_SENSITIVE_KEYS.has(key) || key.startsWith('JWT_')) return true;
    return !this.catalogItem(key) && SECRET_NAME.test(key);
  }
}
