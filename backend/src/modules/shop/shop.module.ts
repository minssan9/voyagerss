import { Module } from '@nestjs/common';
import { ShopController } from './nest-controllers/shop.controller';
import { ShopCatalogService } from './services/shop-catalog.service';

@Module({
  controllers: [ShopController],
  providers: [ShopCatalogService],
})
export class ShopModule {}
