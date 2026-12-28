import { Module } from '@nestjs/common';
import { ScanController } from './scan.controller';
import { ScanService } from './scan.service';
import { VisionConfigStore } from './vision-config.store';
import { VisionController } from './vision.controller';
import { VisionService } from './vision.service';

@Module({
  controllers: [VisionController, ScanController],
  providers: [VisionConfigStore, VisionService, ScanService],
  exports: [VisionConfigStore],
})
export class VisionModule {}
