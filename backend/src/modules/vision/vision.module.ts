import { Module } from '@nestjs/common';
import { RbacModule } from '../rbac/rbac.module';
import { ScanController } from './scan.controller';
import { ScanService } from './scan.service';
import { VisionConfigStore } from './vision-config.store';
import { VisionController } from './vision.controller';
import { VisionService } from './vision.service';

@Module({
  imports: [RbacModule],
  controllers: [VisionController, ScanController],
  providers: [VisionConfigStore, VisionService, ScanService],
  exports: [VisionConfigStore],
})
export class VisionModule {}
