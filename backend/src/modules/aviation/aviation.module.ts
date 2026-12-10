import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { VisionModule } from '../vision/vision.module';
import { AviationService } from './aviation.service';
import { AviationNestController } from './aviation.controller';
import { ChartAnalyzeController } from './charts/chart-analyze.controller';
import { ChartAnalyzeService } from './charts/chart-analyze.service';
import { FaaChartsController } from './faa-charts.controller';
import { FaaChartsService } from './faa-charts.service';
import { FlightTrackController } from './flight-track.controller';
import { FlightTrackService } from './flight-track.service';

@Module({
  imports: [PrismaModule, VisionModule],
  controllers: [AviationNestController, FaaChartsController, ChartAnalyzeController, FlightTrackController],
  providers: [AviationService, FaaChartsService, ChartAnalyzeService, FlightTrackService],
})
export class AviationModule {}
