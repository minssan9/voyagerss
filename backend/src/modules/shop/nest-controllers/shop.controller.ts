import { Body, Controller, Get, ParseIntPipe, Param, Post, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../workschd/guards/jwt-auth.guard';
import { RolesGuard } from '../../workschd/guards/roles.guard';
import { Roles } from '../../workschd/decorators/roles.decorator';
import { ShopCatalogService } from '../services/shop-catalog.service';

/**
 * 3D 상점 카탈로그
 *   GET  /api/shop/products            (공개, 판매 중)
 *   GET  /api/shop/products/:slug      (공개, 판매 중)
 *   GET  /api/shop/admin/products      (ADMIN, 전체)
 *   GET  /api/shop/admin/products/:id  (ADMIN)
 *   POST /api/shop/admin/products      (ADMIN)
 *   PUT  /api/shop/admin/products/:id  (ADMIN, 구성 포함 전체 저장. status=ARCHIVED 로 판매 종료)
 */
@Controller('shop')
export class ShopController {
  constructor(private readonly catalog: ShopCatalogService) {}

  @Get('products')
  list() {
    return this.catalog.listPublished();
  }

  @Get('products/:slug')
  get(@Param('slug') slug: string) {
    return this.catalog.getPublished(slug);
  }

  @Get('admin/products')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  adminList() {
    return this.catalog.listAll();
  }

  @Get('admin/products/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  adminGet(@Param('id', ParseIntPipe) id: number) {
    return this.catalog.getById(id);
  }

  @Post('admin/products')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  create(@Body() body: unknown) {
    return this.catalog.create(body);
  }

  @Put('admin/products/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  update(@Param('id', ParseIntPipe) id: number, @Body() body: unknown) {
    return this.catalog.update(id, body);
  }
}
