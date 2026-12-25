import { BadGatewayException, BadRequestException, Body, Controller, Get, Headers, HttpCode, Post, UseGuards } from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { JwtAuthGuard } from '../../workschd/guards/jwt-auth.guard';
import { AssetService } from '../services/asset.service';
import { TossClient, issueToken } from '../services/toss-client';

export class TossTokenDto {
  @IsString() @IsNotEmpty() @MaxLength(256) clientId!: string;
  @IsString() @IsNotEmpty() @MaxLength(512) clientSecret!: string;
}

// Toss 오류를 401 로 내보내면 프론트 axios 가 앱 로그아웃을 해버리므로 502 로 감쌈
async function relay<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (err) {
    throw new BadGatewayException(err instanceof Error ? err.message : 'Toss request failed');
  }
}

/**
 * 사용자 본인 키로 토스증권 조회 (로그인 사용자). 키·토큰은 브라우저에만 보관되고 서버는 저장·로그 없이 중계만 함
 *   POST /api/asset/toss/token     { clientId, clientSecret } → { accessToken, expiresIn }
 *   GET  /api/asset/toss/summary   X-Toss-Token 헤더 → 계좌별 요약 + 보유종목
 */
@Controller('asset/toss')
@UseGuards(JwtAuthGuard)
export class TossProxyController {
  constructor(private readonly svc: AssetService) {}

  @Post('token')
  @HttpCode(200)
  async token(@Body() dto: TossTokenDto) {
    const r = await relay(issueToken(dto.clientId, dto.clientSecret));
    return { accessToken: r.access_token, expiresIn: r.expires_in };
  }

  @Get('summary')
  summary(@Headers('x-toss-token') token?: string) {
    if (!token) throw new BadRequestException('X-Toss-Token header required');
    return relay(this.svc.collect(new TossClient(fetch, token)));
  }
}
