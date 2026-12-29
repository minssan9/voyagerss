import { Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
import { IsArray, IsEmail, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../../workschd/guards/jwt-auth.guard';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { OwnerPermissionService } from '../owner-permission.service';
import { ModuleSubscriptionService } from '../module-subscription.service';

class SetOwnerPermissionsDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsArray()
  @IsString({ each: true })
  permissions: string[];
}

@Controller('rbac/user-permissions')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class OwnerPermissionController {
  constructor(
    private readonly ownerPermissions: OwnerPermissionService,
    private readonly subscriptions: ModuleSubscriptionService,
  ) {}

  @Get('users')
  async listUsers(@Query('q') q?: string) {
    return { result: 'SUCCESS' as const, data: await this.subscriptions.listAllUsers(q) };
  }

  @Get()
  async lookup(@Query('userId') userId?: string, @Query('email') email?: string) {
    const id = userId || (email ? await this.subscriptions.findUserIdByEmail(email) : null);
    if (!id) {
      return { result: 'SUCCESS' as const, data: { userId: null, modules: [], available: [], permissions: [], availablePermissions: [] } };
    }
    return { result: 'SUCCESS' as const, data: await this.ownerPermissions.describeUser(id) };
  }

  @Put()
  async setPermissions(@Body() body: SetOwnerPermissionsDto) {
    const userId = body.userId || (body.email ? await this.subscriptions.findUserIdByEmail(body.email) : null);
    if (!userId) {
      return { result: 'ERROR' as const, message: 'User not found', data: null };
    }
    return {
      result: 'SUCCESS' as const,
      data: await this.ownerPermissions.setPermissions(userId, body.permissions ?? []),
    };
  }
}
