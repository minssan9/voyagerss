import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './modules/common/common.module';
import { WorkschdModule } from './modules/workschd/workschd.module';
import { AviationModule } from './modules/aviation/aviation.module';
import { RbacModule } from './modules/rbac/rbac.module';
import { VisionModule } from './modules/vision/vision.module';
import { AirspaceModule } from './modules/airspace/airspace.module';
import { IdentityModule } from './modules/identity/identity.module';
import { ConsultingModule } from './modules/consulting/consulting.module';
import { NotifyModule } from './modules/notify/notify.module';
import { AdminModule } from './modules/admin/admin.module';
import { InvestModule } from './modules/invest/invest.module';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    RbacModule,
    CommonModule,
    IdentityModule,
    WorkschdModule,
    AviationModule,
    VisionModule,
    AirspaceModule,
    ConsultingModule,
    NotifyModule,
    AdminModule,
    InvestModule,
  ],
})
export class AppModule {}
