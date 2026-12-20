import { Controller, Get, Post, Put, Param, Body, Query, UseGuards, HttpCode, UnauthorizedException } from '@nestjs/common';
import { AccountService } from '../services/AccountService';
import { AccountScheduleService } from '../services/AccountScheduleService';
import { AuthService } from '../services/AuthService';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkschdSubscriptionGuard } from '../guards/workschd-subscription.guard';
import { AuthUser, CurrentUser, CurrentWorkschdUser, WorkschdAuthUser } from '../decorators/user.decorator';
import { IdentityPrismaService } from '../../identity/identity-prisma.service';

@Controller('workschd')
export class AccountNestController {
  constructor(
    private readonly accountService: AccountService,
    private readonly scheduleService: AccountScheduleService,
    private readonly identity: IdentityPrismaService,
    private readonly authService: AuthService,
  ) {}

  @Post('auth/signup')
  @HttpCode(200)
  async signup(@Body() body: { email: string; password: string; username: string }) {
    return this.authService.signup(body.email, body.password, body.username);
  }

  @Post('accounts')
  async createAccount(@Body() body: { email: string; password: string; username: string }) {
    return this.authService.signup(body.email, body.password, body.username);
  }

  @Get('account')
  @UseGuards(JwtAuthGuard)
  async getCurrentAccount(@CurrentUser() user: AuthUser) {
    if (user.accountId != null) {
      return this.accountService.getAccountById(user.accountId);
    }
    if (!user.identityUserId) {
      throw new UnauthorizedException('Identity profile unavailable');
    }
    const identityUser = await this.identity.user.findUnique({ where: { id: user.identityUserId } });
    if (!identityUser) throw new UnauthorizedException('User not found');
    return {
      accountId: null,
      identityUserId: identityUser.id,
      email: identityUser.email,
      username: identityUser.displayName,
      koreanName: identityUser.displayName,
      accountRoles: [],
      status: identityUser.status,
    };
  }

  @Get('accounts/:id')
  @UseGuards(JwtAuthGuard)
  async getAccount(@Param('id') id: string) {
    return this.accountService.getAccountById(parseInt(id));
  }

  @Put('accounts/profile')
  @UseGuards(JwtAuthGuard)
  async updateProfile(@Body() body: any, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.accountService.updateProfile(user.accountId, body);
  }

  @Post('accounts/change-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async changePassword(@Body() body: any, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.accountService.changePassword(user.accountId, body.currentPassword, body.newPassword);
  }

  @Get('account/:id/task-requests')
  @UseGuards(JwtAuthGuard, WorkschdSubscriptionGuard)
  async getTaskRequests(@Param('id') id: string, @Query() query: { page?: string; size?: string }) {
    return this.scheduleService.getTaskRequests(parseInt(id), {
      page: query.page ? parseInt(query.page, 10) : 0,
      size: query.size ? parseInt(query.size, 10) : 100,
    });
  }

  @Get('account/:id/schedule-preferences')
  @UseGuards(JwtAuthGuard)
  async getSchedulePreferences(@Param('id') id: string) {
    return this.scheduleService.getSchedulePreferences(parseInt(id));
  }

  @Post('account/:id/schedule-preferences')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async saveSchedulePreferences(@Param('id') id: string, @Body() body: any) {
    return this.scheduleService.saveSchedulePreferences(parseInt(id), body);
  }

  @Get('account/:id/unavailable-dates')
  @UseGuards(JwtAuthGuard)
  async getUnavailableDates(@Param('id') id: string) {
    return this.scheduleService.getUnavailableDates(parseInt(id));
  }

  @Post('account/:id/unavailable-dates')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async saveUnavailableDates(@Param('id') id: string, @Body() body: any) {
    return this.scheduleService.saveUnavailableDates(parseInt(id), body);
  }
}
