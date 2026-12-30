import { PrismaClient as WorkschdClient } from '@prisma/client-workschd';
import { PrismaClient as AviationClient } from '@prisma/client-aviation';
import { PrismaClient as AiprClient } from '@prisma/client-aipr';
import { PrismaClient as RbacClient } from '@prisma/client-rbac';
import { PrismaClient as CommonClient } from '@prisma/client-common';
import { PrismaClient as ConsultingClient } from '@prisma/client-consulting';
import { PrismaClient as InvestClient } from '@prisma/client-invest';

export const workschdPrisma = new WorkschdClient();
export const aviationPrisma = new AviationClient();
export const aiprPrisma = new AiprClient();
export const rbacPrisma = new RbacClient();
export const commonPrisma = new CommonClient();
export const consultingPrisma = new ConsultingClient();
export const investPrisma = new InvestClient();
