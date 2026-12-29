import { HttpStatus } from '@nestjs/common';
import { TeamService } from './TeamService';

jest.mock('../../../config/prisma', () => ({
  workschdPrisma: {
    team: {
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    teamMember: {
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
    teamJoinRequest: {
      deleteMany: jest.fn(),
    },
    shop: {
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe('TeamService CRUD (update/delete)', () => {
  const service = new TeamService();
  const prisma = jest.requireMock('../../../config/prisma').workschdPrisma;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('updateTeam updates team details for admin and maps counts', async () => {
    prisma.team.findUnique.mockResolvedValue({ id: 5, name: 'Old' });
    prisma.team.update.mockResolvedValue({
      id: 5,
      name: 'New Team',
      region: 'Incheon',
      scheduleType: 'Monthly',
      teamMembers: [{ id: 1 }, { id: 2 }],
      teamJoinRequests: [],
    });

    const result = await service.updateTeam(5, { name: 'New Team', region: 'Incheon' }, 1, ['ADMIN']);

    expect(result.name).toBe('New Team');
    expect(result.memberCount).toBe(2);
    expect(result.joinRequests).toEqual([]);
  });

  it('deleteTeam blocks deletion when team still has tasks', async () => {
    prisma.team.findUnique.mockResolvedValue({ id: 5, _count: { tasks: 2 } });

    await expect(service.deleteTeam(5, 1, ['ADMIN'])).rejects.toMatchObject({
      status: HttpStatus.BAD_REQUEST,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('deleteTeam cleans dependent records and unlinks shops in transaction', async () => {
    prisma.team.findUnique.mockResolvedValue({ id: 5, _count: { tasks: 0 } });
    const tx = {
      teamJoinRequest: { deleteMany: jest.fn() },
      teamMember: { deleteMany: jest.fn() },
      teamShop: { deleteMany: jest.fn() },
      shop: { updateMany: jest.fn() },
      team: { delete: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (fn: any) => fn(tx));

    const res = await service.deleteTeam(5, 1, ['ADMIN']);

    expect(res.result).toBe('SUCCESS');
    expect(tx.teamJoinRequest.deleteMany).toHaveBeenCalledWith({ where: { teamId: 5 } });
    expect(tx.teamMember.deleteMany).toHaveBeenCalledWith({ where: { teamId: 5 } });
    expect(tx.teamShop.deleteMany).toHaveBeenCalledWith({ where: { teamId: 5 } });
    expect(tx.shop.updateMany).toHaveBeenCalledWith({ where: { teamId: 5 }, data: { teamId: null } });
    expect(tx.team.delete).toHaveBeenCalledWith({ where: { id: 5 } });
  });
});
