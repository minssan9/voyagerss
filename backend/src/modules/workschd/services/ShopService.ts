import { HttpStatus, Injectable } from '@nestjs/common';
import { Shop } from '@prisma/client-workschd';
import { workschdPrisma as prisma } from '../../../config/prisma';
import { I18nHttpException } from '../../common/i18n-http.exception';
import { logWorkschdAudit } from '../utils/audit-logger';

export interface ShopWithTeams extends Shop {
  teamIds: number[];
  teams: Array<{ id: number; name: string }>;
}

const SHOP_INCLUDE = {
  teamShops: {
    include: {
      team: { select: { id: true, name: true } },
    },
  },
} as const;

function extractTeamIds(data: { teamId?: unknown; teamIds?: unknown }): number[] | undefined {
  if (Array.isArray(data.teamIds)) {
    const ids = data.teamIds
      .map((v) => Number(v))
      .filter((n) => Number.isInteger(n) && n > 0);
    return Array.from(new Set(ids));
  }
  if (data.teamId !== undefined && data.teamId !== null && data.teamId !== '') {
    const n = Number(data.teamId);
    if (Number.isInteger(n) && n > 0) return [n];
  }
  return undefined;
}

function formatShop(raw: any): ShopWithTeams {
  const { teamShops = [], ...rest } = raw;
  const teams = (teamShops as Array<{ teamId: number; team?: { id: number; name: string } | null }>)
    .map((ts) => ts.team ?? { id: ts.teamId, name: `#${ts.teamId}` });
  const teamIds = Array.from(
    new Set([
      ...(teamShops as Array<{ teamId: number }>).map((ts) => ts.teamId),
      ...(rest.teamId ? [rest.teamId] : []),
    ]),
  );
  return {
    ...rest,
    teamIds,
    teams,
  };
}

@Injectable()
export class ShopService {
  async createShop(data: any): Promise<ShopWithTeams> {
    const teamIds = extractTeamIds(data) ?? [];
    const created = await prisma.shop.create({
      data: {
        teamId: teamIds[0] ?? null,
        name: data.name,
        district: data.district || data.region || null,
        status: data.status || 'ACTIVE',
        address: data.address || null,
        phone: data.phone || null,
        capacity: data.capacity !== undefined && data.capacity !== '' && data.capacity !== null
          ? Number(data.capacity)
          : null,
        ...(teamIds.length > 0
          ? {
              teamShops: {
                create: teamIds.map((teamId) => ({ teamId })),
              },
            }
          : {}),
      },
      include: SHOP_INCLUDE,
    });
    return formatShop(created);
  }

  async findAll(filters?: { district?: string; status?: string }): Promise<ShopWithTeams[]> {
    const where: Record<string, unknown> = {};
    if (filters?.district) where.district = filters.district;
    if (filters?.status) where.status = filters.status;
    const rows = await prisma.shop.findMany({
      where,
      include: SHOP_INCLUDE,
      orderBy: { id: 'desc' },
    });
    return rows.map(formatShop);
  }

  async getShopById(id: number): Promise<ShopWithTeams | null> {
    const row = await prisma.shop.findUnique({
      where: { id },
      include: SHOP_INCLUDE,
    });
    return row ? formatShop(row) : null;
  }

  async updateShop(id: number, data: any): Promise<ShopWithTeams> {
    const hasTeamIds = Array.isArray(data.teamIds);
    const nextTeamIds = hasTeamIds ? (extractTeamIds(data) ?? []) : undefined;

    if (hasTeamIds && nextTeamIds) {
      await prisma.teamShop.deleteMany({ where: { shopId: id } });
      if (nextTeamIds.length > 0) {
        await prisma.teamShop.createMany({
          data: nextTeamIds.map((teamId) => ({ teamId, shopId: id })),
          skipDuplicates: true,
        });
      }
    }

    const updated = await prisma.shop.update({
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
        ...(hasTeamIds ? { teamId: nextTeamIds?.[0] ?? null } : {}),
      },
      include: SHOP_INCLUDE,
    });
    return formatShop(updated);
  }

  async linkTeam(shopId: number, teamId: number): Promise<ShopWithTeams> {
    const shop = await prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) {
      throw new I18nHttpException('workschd.shop.notFound', HttpStatus.NOT_FOUND);
    }
    await prisma.teamShop.upsert({
      where: { teamId_shopId: { teamId, shopId } },
      create: { teamId, shopId },
      update: {},
    });
    if (!shop.teamId) {
      await prisma.shop.update({ where: { id: shopId }, data: { teamId } });
    }
    const updated = await prisma.shop.findUnique({
      where: { id: shopId },
      include: SHOP_INCLUDE,
    });
    return formatShop(updated);
  }

  async unlinkTeam(shopId: number, teamId: number): Promise<void> {
    const shop = await prisma.shop.findUnique({
      where: { id: shopId },
      include: { teamShops: true },
    });
    if (!shop) {
      throw new I18nHttpException('workschd.shop.notFound', HttpStatus.NOT_FOUND);
    }
    await prisma.teamShop.deleteMany({ where: { teamId, shopId } });
    if (shop.teamId === teamId) {
      const remaining = shop.teamShops.find((ts) => ts.teamId !== teamId);
      await prisma.shop.update({
        where: { id: shopId },
        data: { teamId: remaining?.teamId ?? null },
      });
    }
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
    await prisma.teamShop.deleteMany({ where: { shopId: id } });
    await prisma.shop.delete({
      where: { id },
    });
    logWorkschdAudit({
      action: 'SHOP_DELETED',
      entity: 'SHOP',
      entityId: id,
      actorId: options?.actorId,
      metadata: { name: existing.name, teamId: existing.teamId },
    });
  }

  async findByTeamId(teamId: number): Promise<ShopWithTeams[]> {
    const rows = await prisma.shop.findMany({
      where: {
        OR: [
          { teamShops: { some: { teamId } } },
          { teamId },
        ],
      },
      include: SHOP_INCLUDE,
      orderBy: { id: 'desc' },
    });
    return rows.map(formatShop);
  }

  async findByTeamIdAndDistrict(teamId: number, district: string): Promise<ShopWithTeams[]> {
    const rows = await prisma.shop.findMany({
      where: {
        district,
        OR: [
          { teamShops: { some: { teamId } } },
          { teamId },
        ],
      },
      include: SHOP_INCLUDE,
      orderBy: { id: 'desc' },
    });
    return rows.map(formatShop);
  }

  async findActiveStoresByTeamId(teamId: number): Promise<ShopWithTeams[]> {
    const rows = await prisma.shop.findMany({
      where: {
        status: 'ACTIVE',
        OR: [
          { teamShops: { some: { teamId } } },
          { teamId },
        ],
      },
      include: SHOP_INCLUDE,
      orderBy: { id: 'desc' },
    });
    return rows.map(formatShop);
  }
}
