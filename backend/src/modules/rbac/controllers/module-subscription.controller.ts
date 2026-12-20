import { Body, Controller, Get, Param, Put, Query, UseGuards } from '@nestjs/common';
import { IsBoolean, IsEmail, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../../workschd/guards/jwt-auth.guard';
import { SuperAdminGuard } from '../guards/super-admin.guard';
import { ModuleSubscriptionService } from '../module-subscription.service';

class SetSubscriptionDto {
  @IsBoolean()
  enabled: boolean;

  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

@Controller('rbac/subscriptions')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class ModuleSubscriptionController {
  constructor(private readonly subscriptions: ModuleSubscriptionService) {}

  @Get()
  async lookup(@Query('userId') userId?: string, @Query('email') email?: string) {
    const id = userId || (email ? await this.subscriptions.findUserIdByEmail(email) : null);
    if (!id) return { result: 'SUCCESS' as const, data: { userId: null, modules: [], available: [] } };
    return { result: 'SUCCESS' as const, data: await this.subscriptions.listForUser(id) };
  }

  @Put(':module')
  async setModule(@Param('module') module: string, @Body() body: SetSubscriptionDto) {
    const userId = body.userId || (body.email ? await this.subscriptions.findUserIdByEmail(body.email) : null);
    if (!userId) {
      return { result: 'ERROR' as const, message: 'User not found', data: null };
    }
    return {
      result: 'SUCCESS' as const,
      data: await this.subscriptions.setSubscription(userId, module, body.enabled),
    };
  }
}
