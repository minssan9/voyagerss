import { Body, Controller, Delete, Get, Param, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../workschd/guards/jwt-auth.guard';
import { RolesGuard } from '../../workschd/guards/roles.guard';
import { Roles } from '../../workschd/decorators/roles.decorator';
import { AuthUser, CurrentUser } from '../../workschd/decorators/user.decorator';
import { ConsultingContentService } from '../services/consulting-content.service';

/**
 * 컨설팅 사이트 문구 (locale 별 JSON)
 *   GET    /api/consulting/content/:locale        (공개, 없으면 null → 번들 기본 문구 사용)
 *   GET    /api/consulting/content/:locale/admin  (ADMIN, 수정 정보 포함)
 *   PUT    /api/consulting/content/:locale        (ADMIN, { content })
 *   DELETE /api/consulting/content/:locale        (ADMIN, 기본 문구로 복귀)
 */
@Controller('consulting/content')
export class ConsultingContentController {
  constructor(private readonly svc: ConsultingContentService) {}

  @Get(':locale')
  async get(@Param('locale') locale: string) {
    return { content: await this.svc.get(locale) };
  }

  @Get(':locale/admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getMeta(@Param('locale') locale: string) {
    return this.svc.getMeta(locale);
  }

  @Put(':locale')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  save(@Param('locale') locale: string, @Body('content') content: unknown, @CurrentUser() user: AuthUser) {
    return this.svc.save(locale, content, user.email);
  }

  @Delete(':locale')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  reset(@Param('locale') locale: string) {
    return this.svc.reset(locale);
  }
}
