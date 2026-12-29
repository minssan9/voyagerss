import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { AccountService } from '../services/AccountService';
import { AccountScheduleService } from '../services/AccountScheduleService';
import { AuthService } from '../services/AuthService';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { WorkschdSubscriptionGuard } from '../guards/workschd-subscription.guard';
import { AuthUser, CurrentUser, CurrentWorkschdUser, WorkschdAuthUser } from '../decorators/user.decorator';
import { IdentityPrismaService } from '../../identity/identity-prisma.service';
import { I18nHttpException } from '../../common/i18n-http.exception';
import { omitAccountSecrets } from '../utils/sanitize-account';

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
      const account = await this.accountService.getAccountById(user.accountId);
      return account ? omitAccountSecrets(account) : null;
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
  async getAccount(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const accountId = parseInt(id, 10);
    this.assertSelfOrAdmin(user, accountId);
    const account = await this.accountService.getAccountById(accountId);
    return account ? omitAccountSecrets(account) : null;
  }

  @Put('accounts/profile')
  @UseGuards(JwtAuthGuard)
  async updateProfile(@Body() body: any, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    const account = await this.accountService.updateProfile(user.accountId, body);
    return omitAccountSecrets(account);
  }

  @Post('accounts/change-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async changePassword(@Body() body: any, @CurrentWorkschdUser() user: WorkschdAuthUser) {
    return this.accountService.changePassword(user.accountId, body.currentPassword, body.newPassword);
  }

  @Get('account/:id/task-requests')
  @UseGuards(JwtAuthGuard, WorkschdSubscriptionGuard)
  async getTaskRequests(@Param('id') id: string, @Query() query: { page?: string; size?: string }, @CurrentUser() user: AuthUser) {
    const accountId = parseInt(id, 10);
    this.assertSelfOrAdmin(user, accountId);
    return this.scheduleService.getTaskRequests(accountId, {
      page: query.page ? parseInt(query.page, 10) : 0,
      size: query.size ? parseInt(query.size, 10) : 100,
    });
  }

  @Get('account/:id/schedule-preferences')
  @UseGuards(JwtAuthGuard)
  async getSchedulePreferences(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const accountId = parseInt(id, 10);
    this.assertSelfOrAdmin(user, accountId);
    return this.scheduleService.getSchedulePreferences(accountId);
  }

  @Post('account/:id/schedule-preferences')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async saveSchedulePreferences(@Param('id') id: string, @Body() body: any, @CurrentUser() user: AuthUser) {
    const accountId = parseInt(id, 10);
    this.assertSelfOrAdmin(user, accountId);
    return this.scheduleService.saveSchedulePreferences(accountId, body);
  }

  @Get('account/:id/unavailable-dates')
  @UseGuards(JwtAuthGuard)
  async getUnavailableDates(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const accountId = parseInt(id, 10);
    this.assertSelfOrAdmin(user, accountId);
    return this.scheduleService.getUnavailableDates(accountId);
  }

  @Post('account/:id/unavailable-dates')
  @UseGuards(JwtAuthGuard)
  @HttpCode(200)
  async saveUnavailableDates(@Param('id') id: string, @Body() body: any, @CurrentUser() user: AuthUser) {
    const accountId = parseInt(id, 10);
    this.assertSelfOrAdmin(user, accountId);
    return this.scheduleService.saveUnavailableDates(accountId, body);
  }

  private assertSelfOrAdmin(user: AuthUser, targetAccountId: number): void {
    if (user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN')) {
      return;
    }
    if (user.accountId !== targetAccountId) {
      throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
    }
  }
}