import { HttpStatus } from '@nestjs/common';
import { ShopService } from './ShopService';

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    shop: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      delete: jest.fn(),
    },
    teamShop: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

describe('ShopService', () => {
  const service = new ShopService();
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('createShop persists district, phone, capacity, status, and N:N teamShops links', async () => {
    prisma.shop.create.mockResolvedValue({
      id: 1,
      teamId: 2,
      name: 'Hall 1',
      district: 'Namdong',
      phone: '032-111-2222',
      capacity: 10,
      status: 'ACTIVE',
      teamShops: [
        { teamId: 2, team: { id: 2, name: 'Team A' } },
        { teamId: 5, team: { id: 5, name: 'Team B' } },
      ],
    });

    const shop = await service.createShop({
      teamIds: [2, 5],
      name: 'Hall 1',
      district: 'Namdong',
      phone: '032-111-2222',
      capacity: '10',
    });

    expect(prisma.shop.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        teamId: 2,
        name: 'Hall 1',
        district: 'Namdong',
        phone: '032-111-2222',
        capacity: 10,
        status: 'ACTIVE',
        teamShops: {
          create: [{ teamId: 2 }, { teamId: 5 }],
        },
      }),
    }));
    expect(shop.id).toBe(1);
    expect(shop.teamIds).toEqual([2, 5]);
    expect(shop.teams).toHaveLength(2);
  });

  it('updateShop syncs teamIds N:N links and returns updated shop record', async () => {
    const updated = {
      id: 1,
      teamId: 3,
      name: 'Updated Hall',
      district: 'Jung-gu',
      status: 'INACTIVE',
      teamShops: [{ teamId: 3, team: { id: 3, name: 'Team C' } }],
    };
    prisma.shop.update.mockResolvedValue(updated);

    const result = await service.updateShop(1, {
      name: 'Updated Hall',
      district: 'Jung-gu',
      status: 'INACTIVE',
      teamIds: [3],
    });

    expect(prisma.teamShop.deleteMany).toHaveBeenCalledWith({ where: { shopId: 1 } });
    expect(prisma.teamShop.createMany).toHaveBeenCalledWith({
      data: [{ teamId: 3, shopId: 1 }],
      skipDuplicates: true,
    });
    expect(result.teamIds).toEqual([3]);
  });

  it('linkTeam and unlinkTeam manage team_shop links without deleting the shop', async () => {
    prisma.shop.findUnique
      .mockResolvedValueOnce({ id: 1, teamId: null })
      .mockResolvedValueOnce({
        id: 1,
        teamId: 4,
        teamShops: [{ teamId: 4, team: { id: 4, name: 'Team D' } }],
      });

    const linked = await service.linkTeam(1, 4);
    expect(prisma.teamShop.upsert).toHaveBeenCalledWith({
      where: { teamId_shopId: { teamId: 4, shopId: 1 } },
      create: { teamId: 4, shopId: 1 },
      update: {},
    });
    expect(linked.teamIds).toEqual([4]);

    prisma.shop.findUnique.mockResolvedValueOnce({
      id: 1,
      teamId: 4,
      teamShops: [{ teamId: 4 }, { teamId: 9 }],
    });
    await service.unlinkTeam(1, 4);
    expect(prisma.teamShop.deleteMany).toHaveBeenCalledWith({ where: { teamId: 4, shopId: 1 } });
    expect(prisma.shop.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { teamId: 9 } });
  });

  it('deleteShop blocks deletion when shop has tasks', async () => {
    prisma.shop.findUnique.mockResolvedValue({ id: 1, _count: { tasks: 1 } });

    await expect(service.deleteShop(1)).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
    });
    expect(prisma.shop.delete).not.toHaveBeenCalled();
  });
});
