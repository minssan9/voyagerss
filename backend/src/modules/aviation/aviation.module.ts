import { Module } from '@nestjs/common';
import { AviationService } from './aviation.service';
import { AviationNestController } from './aviation.controller';
import { FaaChartsController } from './faa-charts.controller';
import { FaaChartsService } from './faa-charts.service';

@Module({
  controllers: [AviationNestController, FaaChartsController],
  providers: [AviationService, FaaChartsService],
})
export class AviationModule {}
