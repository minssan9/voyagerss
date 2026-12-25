import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../workschd/guards/jwt-auth.guard';
import { RolesGuard } from '../../workschd/guards/roles.guard';
import { Roles } from '../../workschd/decorators/roles.decorator';
import { AssetService } from '../services/asset.service';

/**
 * 증권 계좌 모니터링 (ADMIN)
 *   GET  /api/asset/overview          최근 스냅샷 요약 + 보유종목
 *   GET  /api/asset/history?days=90   일자별 합산 추이
 *   POST /api/asset/sync              즉시 수집 (Telegram/Slack 요약 발송 포함)
 *   POST /api/asset/notify/test       Telegram/Slack 테스트 발송 (채널별 결과)
 */
@Controller('asset')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AssetController {
  constructor(private readonly svc: AssetService) {}

  @Get('overview')
  overview() {
    return this.svc.overview();
  }

  @Get('history')
  history(@Query('days') days?: string) {
    const n = Number(days);
    return this.svc.history(Number.isInteger(n) && n > 0 && n <= 3650 ? n : 90);
  }

  @Post('sync')
  sync() {
    return this.svc.sync();
  }

  @Post('notify/test')
  testNotify() {
    return this.svc.testNotify();
  }
}
