import { HttpStatus } from '@nestjs/common';
import { ShopService } from './ShopService';

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    shop: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

describe('ShopService', () => {
  const service = new ShopService();
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('createShop persists district, phone, capacity, and status', async () => {
    prisma.shop.create.mockResolvedValue({
      id: 1,
      teamId: 2,
      name: 'Hall 1',
      district: 'Namdong',
      phone: '032-111-2222',
      capacity: 10,
      status: 'ACTIVE',
    });

    const shop = await service.createShop({
      teamId: 2,
      name: 'Hall 1',
      district: 'Namdong',
      phone: '032-111-2222',
      capacity: '10',
    });

    expect(prisma.shop.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        teamId: 2,
        name: 'Hall 1',
        district: 'Namdong',
        phone: '032-111-2222',
        capacity: 10,
        status: 'ACTIVE',
      }),
    });
    expect(shop.id).toBe(1);
  });

  it('updateShop returns updated shop record', async () => {
    const updated = { id: 1, name: 'Updated Hall', district: 'Jung-gu', status: 'INACTIVE' };
    prisma.shop.update.mockResolvedValue(updated);

    const result = await service.updateShop(1, { name: 'Updated Hall', district: 'Jung-gu', status: 'INACTIVE' });

    expect(result).toEqual(updated);
  });

  it('deleteShop blocks deletion when shop has tasks', async () => {
    prisma.shop.findUnique.mockResolvedValue({ id: 1, _count: { tasks: 1 } });

    await expect(service.deleteShop(1)).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
    });
    expect(prisma.shop.delete).not.toHaveBeenCalled();
  });
});
