import { Global, Module } from '@nestjs/common';
import { WorkschdPrismaService } from './workschd-prisma.service';
import { AviationPrismaService } from './aviation-prisma.service';
import { AiprPrismaService } from './aipr-prisma.service';
import { RbacPrismaService } from './rbac-prisma.service';
import { InvestPrismaService } from './invest-prisma.service';

@Global()
@Module({
  providers: [WorkschdPrismaService, AviationPrismaService, AiprPrismaService, RbacPrismaService, InvestPrismaService],
  exports: [WorkschdPrismaService, AviationPrismaService, AiprPrismaService, RbacPrismaService, InvestPrismaService],
})
export class PrismaModule {}
