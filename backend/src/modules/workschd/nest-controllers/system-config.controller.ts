import { BadRequestException, Controller, Get, Post, Put, Delete, Param, Body, Query, UseGuards, HttpCode } from '@nestjs/common';
import { SystemConfigService } from '../services/SystemConfigService';
import { IntegrationTestService } from '../services/integration-test.service';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkschdSubscriptionGuard } from '../guards/workschd-subscription.guard';
import { RbacGuard } from '../../rbac/guards/rbac.guard';
import { RequireSuperAdmin } from '../../rbac/decorators/require-super-admin.decorator';
import { CurrentUser, AuthUser } from '../decorators/user.decorator';

@Controller('workschd/admin/config')
@UseGuards(JwtAuthGuard, WorkschdSubscriptionGuard, RbacGuard)
@RequireSuperAdmin()
export class SystemConfigNestController {
  constructor(
    private readonly svc: SystemConfigService,
    private readonly integrations: IntegrationTestService,
  ) {}

  @Get('categories')
  async getCategories() {
    const categories = await this.svc.getCategories();
    return { data: categories };
  }

  @Get()
  async listConfigs(@Query('category') category?: string) {
    const items = await this.svc.listConfigs(category);
    return { data: items, total: items.length };
  }

  @Post('reload')
  @HttpCode(200)
  async reloadConfigs() {
    await this.svc.reloadAll();
    return { message: 'Config cache reloaded from DB' };
  }

  @Get('catalog')
  getCatalog(@Query('categories') categories?: string) {
    const list =
      categories && categories.trim().length > 0
        ? categories.split(',').map((c) => c.trim())
        : undefined;
    return { data: this.svc.getCatalog(list) };
  }

  @Post('ensure-catalog')
  @HttpCode(200)
  async ensureCatalog(
    @Body() body: { categories?: string[] },
    @CurrentUser() user: AuthUser,
  ) {
    const categories = body?.categories?.length ? body.categories : [];
    const created = await this.svc.ensureCatalogKeys(categories, user.email);
    return { message: 'Catalog keys ensured', created };
  }

  @Get('integrations')
  listIntegrations() {
    return { data: this.integrations.list() };
  }

  @Post('integrations/:id/test')
  @HttpCode(200)
  async testIntegration(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return { data: await this.integrations.test(id, user.email) };
  }

  @Get(':key')
  getConfig(@Param('key') key: string) {
    return this.svc.getConfig(key);
  }

  @Put(':key')
  @HttpCode(200)
  async upsertConfig(
    @Param('key') key: string,
    @Body() body: any,
    @CurrentUser() user: AuthUser,
  ) {
    if (!key.startsWith('SMTP_') && key !== 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED') {
      throw new BadRequestException('Only SMTP and Kakao notification settings can be changed here; other keys come from env');
    }
    if (key === 'SMTP_PASS' && !String(body?.value ?? '').trim()) {
      return { message: 'SMTP_PASS unchanged' };
    }
    const { value, isEncrypted, description, category } = body;
    await this.svc.upsertConfig(key, String(value), { isEncrypted, description, category }, user.email);
    return { message: `Config "${key}" saved successfully` };
  }

  @Delete(':key')
  async deleteConfig(@Param('key') key: string) {
    if (!key.startsWith('SMTP_')) {
      throw new BadRequestException('Only SMTP settings can be deleted here');
    }
    await this.svc.deleteConfig(key);
    return { message: `Config "${key}" deleted successfully` };
  }
}
