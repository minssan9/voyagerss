import {
  Body, Controller, Get, Headers, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Query, RawBodyRequest, Req, UnauthorizedException, UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../workschd/guards/jwt-auth.guard';
import { RolesGuard } from '../../workschd/guards/roles.guard';
import { Roles } from '../../workschd/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../../workschd/decorators/user.decorator';
import { ConsultingPaymentService, PaddleEvent } from '../services/consulting-payment.service';

function requireIdentity(user: AuthUser): string {
  if (!user.identityUserId) throw new UnauthorizedException('Identity login required');
  return user.identityUserId;
}

/**
 * 컨설팅 결제 (Paddle)
 *   GET  /api/consulting/payments/prices                        (공개, product_price)
 *   POST /api/consulting/payments/webhook                       (Paddle → 서명 검증)
 *   POST /api/consulting/payments/checkout                      (로그인, { product, hours })
 *   GET  /api/consulting/payments/me                            (로그인)
 *   POST /api/consulting/payments/me/subscriptions/:id/cancel   (로그인, 자동갱신 해지)
 *   POST /api/consulting/payments/me/subscriptions/:id/resume   (로그인, 해지 예약 취소)
 *   GET  /api/consulting/payments                               (ADMIN)
 *   GET  /api/consulting/payments/subscriptions                 (ADMIN)
 *   POST /api/consulting/payments/:id/refund                    (ADMIN, { reason })
 *   POST /api/consulting/payments/subscriptions/:id/cancel      (ADMIN)
 */
@Controller('consulting/payments')
export class ConsultingPaymentController {
  constructor(private readonly svc: ConsultingPaymentService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async webhook(@Req() req: RawBodyRequest<Request>, @Headers('paddle-signature') signature: string, @Body() body: PaddleEvent) {
    if (!this.svc.verify(req.rawBody, signature)) throw new UnauthorizedException('Invalid signature');
    await this.svc.handleEvent(body);
    return { received: true };
  }

  @Post('checkout')
  @UseGuards(JwtAuthGuard)
  checkout(@CurrentUser() user: AuthUser, @Body('product') product: string, @Body('hours') hours?: number) {
    return this.svc.createCheckout({ identityUserId: requireIdentity(user), email: user.email }, product, hours);
  }

  @Get('prices')
  prices() {
    return this.svc.listPrices();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  mine(@CurrentUser() user: AuthUser) {
    return this.svc.findMine(requireIdentity(user));
  }

  @Post('me/subscriptions/:id/cancel')
  @UseGuards(JwtAuthGuard)
  cancelMine(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.svc.cancelSubscription(id, requireIdentity(user));
  }

  @Post('me/subscriptions/:id/resume')
  @UseGuards(JwtAuthGuard)
  resumeMine(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.svc.resumeSubscription(id, requireIdentity(user));
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  findAll(
    @Query('status') status?: string, @Query('product') product?: string, @Query('q') q?: string,
    @Query('page') page?: string, @Query('pageSize') pageSize?: string,
  ) {
    return this.svc.findAll({ status, product, q, page: page ? Number(page) : undefined, pageSize: pageSize ? Number(pageSize) : undefined });
  }

  @Get('subscriptions')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  findSubscriptions(@Query('status') status?: string, @Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.svc.findSubscriptions({ status, page: page ? Number(page) : undefined, pageSize: pageSize ? Number(pageSize) : undefined });
  }

  @Post('subscriptions/:id/cancel')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  cancelByAdmin(@Param('id', ParseIntPipe) id: number) {
    return this.svc.cancelSubscription(id);
  }

  @Post(':id/refund')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  refund(@Param('id', ParseIntPipe) id: number, @Body('reason') reason: string) {
    return this.svc.refund(id, reason);
  }
}
