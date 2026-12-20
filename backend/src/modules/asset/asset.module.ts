import { Module } from '@nestjs/common';
import { AssetController } from './nest-controllers/asset.controller';
import { TossProxyController } from './nest-controllers/toss-proxy.controller';
import { AssetService } from './services/asset.service';

@Module({
  controllers: [AssetController, TossProxyController],
  providers: [AssetService],
})
export class AssetModule {}
