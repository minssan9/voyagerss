import { HttpStatus, Injectable } from '@nestjs/common';
import { Shop } from '@prisma/client-workschd';
import { workschdPrisma as prisma } from '../../../config/prisma';
import { I18nHttpException } from '../../common/i18n-http.exception';
import { logWorkschdAudit } from '../utils/audit-logger';

@Injectable()
export class ShopService {
    async createShop(data: any): Promise<Shop> {
        return await prisma.shop.create({
            data: {
                teamId: data.teamId,
                name: data.name,
                district: data.district || data.region || null,
                status: data.status || 'ACTIVE',
                address: data.address || null,
                phone: data.phone || null,
                capacity: data.capacity !== undefined && data.capacity !== '' && data.capacity !== null
                    ? Number(data.capacity)
                    : null,
            }
        });
    }

    async getShopById(id: number): Promise<Shop | null> {
        return await prisma.shop.findUnique({
            where: { id }
        });
    }

    async updateShop(id: number, data: any): Promise<Shop> {
        return await prisma.shop.update({
            where: { id },
            data: {
                name: data.name,
                district: data.district !== undefined ? data.district : data.region,
                status: data.status,
                address: data.address,
                phone: data.phone,
                capacity: data.capacity !== undefined
                    ? (data.capacity === '' || data.capacity === null ? null : Number(data.capacity))
                    : undefined,
            }
        });
    }

    async deleteShop(id: number, options?: { soft?: boolean; actorId?: number }): Promise<void> {
        const existing = await prisma.shop.findUnique({
            where: { id },
            include: { _count: { select: { tasks: true } } },
        });
        if (!existing) {
            throw new I18nHttpException('workschd.shop.notFound', HttpStatus.NOT_FOUND);
        }
        if (options?.soft) {
            await prisma.shop.update({
                where: { id },
                data: { status: 'INACTIVE' },
            });
            logWorkschdAudit({
                action: 'SHOP_ARCHIVED',
                entity: 'SHOP',
                entityId: id,
                actorId: options.actorId,
                metadata: { name: existing.name, teamId: existing.teamId },
            });
            return;
        }
        if (existing._count.tasks > 0) {
            throw new I18nHttpException('workschd.shop.hasTasks', HttpStatus.BAD_REQUEST);
        }
        await prisma.shop.delete({
            where: { id }
        });
        logWorkschdAudit({
            action: 'SHOP_DELETED',
            entity: 'SHOP',
            entityId: id,
            actorId: options?.actorId,
            metadata: { name: existing.name, teamId: existing.teamId },
        });
    }

    async findByTeamId(teamId: number): Promise<Shop[]> {
        return await prisma.shop.findMany({
            where: { teamId }
        });
    }

    async findByTeamIdAndDistrict(teamId: number, district: string): Promise<Shop[]> {
        return await prisma.shop.findMany({
            where: {
                teamId,
                district
            }
        });
    }

    async findActiveStoresByTeamId(teamId: number): Promise<Shop[]> {
        return await prisma.shop.findMany({
            where: {
                teamId,
                status: 'ACTIVE'
            }
        });
    }
}
