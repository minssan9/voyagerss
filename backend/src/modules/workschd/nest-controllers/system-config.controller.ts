import { BadRequestException, Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards, HttpCode, ForbiddenException } from '@nestjs/common';
import { ConfigCatalogItem, SystemConfigService } from '../services/SystemConfigService';
import { IntegrationTestService } from '../services/integration-test.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RbacGuard } from '../../rbac/guards/rbac.guard';
import { RbacService } from '../../rbac/rbac.service';
import { CurrentUser, AuthUser } from '../decorators/user.decorator';
import { isConfigCatalogEnsureEnabled } from '../../../config/background-jobs';
import { configScope, isHiddenConfigKey } from '../services/config-scope';

@Controller('workschd/admin/config')
@UseGuards(JwtAuthGuard, RbacGuard)
export class SystemConfigNestController {
  constructor(
    private readonly svc: SystemConfigService,
    private readonly integrations: IntegrationTestService,
    private readonly rbac: RbacService,
  ) {}

  @Get('categories')
  async getCategories(@CurrentUser() user: AuthUser) {
    await this.requireSuperAdmin(user);
    const categories = await this.svc.getCategories();
    return { data: categories };
  }

  @Get()
  async listConfigs(@CurrentUser() user: AuthUser, @Query('category') category?: string) {
    await this.requireSuperAdmin(user);
    const items = await this.svc.listConfigs(category);
    return { data: items, total: items.length };
  }

  @Post('reload')
  @HttpCode(200)
  async reloadConfigs(@CurrentUser() user: AuthUser) {
    await this.requireSuperAdmin(user);
    await this.svc.reloadAll();
    return { message: 'Config cache reloaded from DB' };
  }

  @Get('catalog')
  async getCatalog(@CurrentUser() user: AuthUser, @Query('categories') categories?: string) {
    const list =
      categories && categories.trim().length > 0
        ? categories.split(',').map((c) => c.trim())
        : undefined;
    const items = this.svc.getCatalog(list);
    const allowed: ConfigCatalogItem[] = [];
    for (const item of items) {
      if (await this.canAccess(user, item.key, item.category)) allowed.push(item);
    }
    return { data: allowed };
  }

  @Post('ensure-catalog')
  @HttpCode(200)
  async ensureCatalog(
    @Body() body: { categories?: string[] },
    @CurrentUser() user: AuthUser,
  ) {
    if (!isConfigCatalogEnsureEnabled()) {
      return { message: 'Catalog ensure disabled', created: 0 };
    }
    const categories = body?.categories?.length ? body.categories : [];
    if (!(await this.isSuperAdmin(user))) {
      const catalog = this.svc.getCatalog(categories.length ? categories : undefined);
      const allowed: string[] = [];
      for (const item of catalog) {
        if (await this.canAccess(user, item.key, item.category)) allowed.push(item.key);
      }
      if (!allowed.length) throw new ForbiddenException('Config access denied');
      const created = await this.svc.ensureCatalogKeys(categories, user.email, allowed);
      return { message: 'Catalog keys ensured', created };
    }
    const created = await this.svc.ensureCatalogKeys(categories, user.email);
    return { message: 'Catalog keys ensured', created };
  }

  @Get('integrations')
  async listIntegrations(@CurrentUser() user: AuthUser) {
    await this.requireSuperAdmin(user);
    return { data: this.integrations.list() };
  }

  @Post('integrations/:id/test')
  @HttpCode(200)
  async testIntegration(
    @Param('id') id: string,
    @Body() body: { notify?: boolean },
    @CurrentUser() user: AuthUser,
  ) {
    await this.requireSuperAdmin(user);
    return { data: await this.integrations.test(id, user.email, { notify: Boolean(body?.notify) }) };
  }

  @Get('batch-values')
  async getBatchValues(@CurrentUser() user: AuthUser, @Query('keys') keysParam?: string) {
    const keys = (keysParam ?? '')
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const catalog = new Map(this.svc.getCatalog().map((item) => [item.key, item]));
    const allowed: string[] = [];
    for (const key of new Set(keys)) {
      const item = catalog.get(key);
      if (item && (await this.canAccess(user, key, item.category))) allowed.push(key);
    }
    return { data: await this.svc.getBatchValues(allowed) };
  }

  @Get(':key')
  async getConfig(@Param('key') key: string, @CurrentUser() user: AuthUser) {
    const detail = await this.svc.getConfig(key);
    const catalog = this.svc.getCatalog().find((item) => item.key === key);
    const category = detail?.category ?? catalog?.category ?? 'general';
    if (!(await this.canAccess(user, key, category))) {
      throw new ForbiddenException('Config access denied');
    }
    return detail;
  }

  @Put(':key')
  @HttpCode(200)
  async upsertConfig(
    @Param('key') key: string,
    @Body() body: any,
    @CurrentUser() user: AuthUser,
  ) {
    if (isHiddenConfigKey(key)) {
      throw new BadRequestException('This key cannot be changed here');
    }
    const catalog = this.svc.getCatalog().find((item) => item.key === key);
    if (!catalog) {
      throw new BadRequestException('Unknown config key');
    }
    if (!(await this.canAccess(user, key, catalog.category))) {
      throw new ForbiddenException('Config access denied');
    }
    if (catalog.isSecret && (!String(body?.value ?? '').trim() || String(body.value) === '********')) {
      return { message: `${key} unchanged` };
    }
    const { value, description } = body;
    await this.svc.upsertConfig(
      key,
      String(value ?? ''),
      {
        isEncrypted: catalog.isSecret,
        description: description ?? catalog.description ?? undefined,
        category: catalog.category,
      },
      user.email,
    );
    return { message: `Config "${key}" saved successfully` };
  }

  @Delete(':key')
  async deleteConfig(@Param('key') key: string, @CurrentUser() user: AuthUser) {
    await this.requireSuperAdmin(user);
    if (!key.startsWith('SMTP_')) {
      throw new BadRequestException('Only SMTP settings can be deleted here');
    }
    await this.svc.deleteConfig(key);
    return { message: `Config "${key}" deleted successfully` };
  }

  private async isSuperAdmin(user: AuthUser): Promise<boolean> {
    return Boolean(user.identityUserId && (await this.rbac.isSuperAdmin(user.identityUserId)));
  }

  private async requireSuperAdmin(user: AuthUser): Promise<void> {
    if (!(await this.isSuperAdmin(user))) {
      throw new ForbiddenException('Super admin access required');
    }
  }

  private async canAccess(user: AuthUser, key: string, category: string): Promise<boolean> {
    if (isHiddenConfigKey(key)) return false;
    if (await this.isSuperAdmin(user)) return true;
    const scope = configScope(key, category);
    if (scope === 'platform' || !user.identityUserId) return false;
    const roles = await this.rbac.getSubjectRoles(scope, user.identityUserId);
    return roles.some((row) => row.role.code === 'ADMIN' || row.role.code === 'SUPER_ADMIN');
  }
}
