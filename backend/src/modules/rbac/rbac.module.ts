import { Module } from '@nestjs/common';
import { RbacService } from './rbac.service';
import { RbacSyncService } from './rbac-sync.service';
import { RbacAssignmentService } from './rbac-assignment.service';
import { ModuleSubscriptionService } from './module-subscription.service';
import { OwnerPermissionService } from './owner-permission.service';
import { RbacGuard } from './guards/rbac.guard';
import { SuperAdminGuard } from './guards/super-admin.guard';
import { RbacAdminController } from './controllers/rbac-admin.controller';
import { RbacMeController } from './controllers/rbac-me.controller';
import { ModuleSubscriptionController } from './controllers/module-subscription.controller';
import { OwnerPermissionController } from './controllers/owner-permission.controller';
import { IdentityPrismaService } from '../identity/identity-prisma.service';

@Module({
  controllers: [RbacAdminController, RbacMeController, ModuleSubscriptionController, OwnerPermissionController],
  providers: [
    RbacService,
    RbacSyncService,
    RbacAssignmentService,
    ModuleSubscriptionService,
    OwnerPermissionService,
    RbacGuard,
    SuperAdminGuard,
    IdentityPrismaService,
  ],
  exports: [RbacService, RbacSyncService, RbacAssignmentService, ModuleSubscriptionService, OwnerPermissionService, RbacGuard, SuperAdminGuard],
})
export class RbacModule {}
