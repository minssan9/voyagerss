import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { ConsultingModule } from '../consulting/consulting.module';
import { RbacModule } from '../rbac/rbac.module';
import { AdminController } from './admin.controller';
import { AdminUserService } from './admin-user.service';
import { AdminRecordService } from './admin-record.service';
import { AdminConfigService } from './admin-config.service';
import { SystemConfigService } from '../workschd/services/SystemConfigService';

@Module({
  imports: [IdentityModule, RbacModule, ConsultingModule],
  controllers: [AdminController],
  providers: [AdminUserService, AdminRecordService, AdminConfigService, SystemConfigService],
})
export class AdminModule {}
