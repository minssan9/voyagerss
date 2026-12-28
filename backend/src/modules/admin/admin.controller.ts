import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../workschd/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../workschd/decorators/user.decorator';
import { SuperAdminGuard } from '../rbac/guards/super-admin.guard';
import { AdminUserService, CreateAdminUserDto, UpdateAdminUserDto } from './admin-user.service';
import { AdminRecordService } from './admin-record.service';
import { AdminConfigService, CreateAdminConfigDto, UpdateAdminConfigDto } from './admin-config.service';

const ok = (data: unknown = null) => ({ result: 'SUCCESS' as const, message: 'OK', data });

@Controller('admin')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class AdminController {
  constructor(
    private readonly users: AdminUserService,
    private readonly records: AdminRecordService,
    private readonly config: AdminConfigService,
  ) {}

  @Get('users')
  async listUsers() {
    return ok(await this.users.list());
  }

  @Get('users/:id')
  async getUser(@Param('id') id: string) {
    return ok(await this.users.get(id));
  }

  @Post('users')
  async createUser(@Body() dto: CreateAdminUserDto) {
    return ok(await this.users.create(dto));
  }

  @Put('users/:id')
  async updateUser(@Param('id') id: string, @Body() dto: UpdateAdminUserDto, @CurrentUser() actor: AuthUser) {
    return ok(await this.users.update(id, dto, actor.identityUserId!));
  }

  @Delete('users/:id')
  async deleteUser(@Param('id') id: string, @CurrentUser() actor: AuthUser) {
    await this.users.remove(id, actor.identityUserId!);
    return ok();
  }

  @Get('records')
  async describeRecords() {
    return ok(await this.records.describe());
  }

  @Get('records/:resource')
  async listRecords(@Param('resource') resource: string) {
    return ok(await this.records.list(resource));
  }

  @Get('records/:resource/:id')
  async getRecord(@Param('resource') resource: string, @Param('id') id: string) {
    return ok(await this.records.get(resource, id));
  }

  @Post('records/:resource')
  async createRecord(@Param('resource') resource: string, @Body() body: Record<string, unknown>, @CurrentUser() actor: AuthUser) {
    return ok(await this.records.create(resource, body, actor.email));
  }

  @Put('records/:resource/:id')
  async updateRecord(@Param('resource') resource: string, @Param('id') id: string, @Body() body: Record<string, unknown>, @CurrentUser() actor: AuthUser) {
    return ok(await this.records.update(resource, id, body, actor.email));
  }

  @Delete('records/:resource/:id')
  async deleteRecord(@Param('resource') resource: string, @Param('id') id: string) {
    await this.records.remove(resource, id);
    return ok();
  }

  @Get('config')
  async listConfig() {
    return ok(await this.config.list());
  }

  @Post('config')
  async createConfig(@Body() dto: CreateAdminConfigDto, @CurrentUser() actor: AuthUser) {
    await this.config.create(dto, actor.email);
    return ok();
  }

  @Put('config/:key')
  async updateConfig(@Param('key') key: string, @Body() dto: UpdateAdminConfigDto, @CurrentUser() actor: AuthUser) {
    await this.config.update(key, dto, actor.email);
    return ok();
  }

  @Delete('config/:key')
  async deleteConfig(@Param('key') key: string) {
    await this.config.remove(key);
    return ok();
  }
}
