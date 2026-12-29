import { TaskNestController } from '../nest-controllers/task.controller';
import { TeamNestController } from '../nest-controllers/team.controller';
import { ShopNestController } from '../nest-controllers/shop.controller';
import { WorkschdAuthUser } from '../decorators/user.decorator';

describe('Workschd NestJS Admin Controllers Contract Tests', () => {
  const adminUser: WorkschdAuthUser = {
    accountId: 1,
    email: 'admin@voyagerss.com',
    roles: ['ADMIN', 'TEAM_LEADER'],
  };

  describe('TeamNestController', () => {
    const teamService = {
      getTeams: jest.fn(),
      getTeamById: jest.fn(),
      createTeam: jest.fn(),
      updateTeam: jest.fn(),
      deleteTeam: jest.fn(),
    } as any;
    const controller = new TeamNestController(teamService);

    beforeEach(() => jest.clearAllMocks());

    it('delegates PUT /workschd/team/:id to updateTeam with actor info', async () => {
      teamService.updateTeam.mockResolvedValue({ id: 5, name: '인천 본부팀', region: '인천' });
      const res = await controller.updateTeam('5', { name: '인천 본부팀', region: '인천' }, adminUser);
      expect(teamService.updateTeam).toHaveBeenCalledWith(5, { name: '인천 본부팀', region: '인천' }, 1, adminUser.roles);
      expect(res).toMatchObject({ id: 5, name: '인천 본부팀' });
    });

    it('delegates DELETE /workschd/team/:id to deleteTeam with actor info', async () => {
      teamService.deleteTeam.mockResolvedValue({ result: 'SUCCESS', data: { id: 5 } });
      await controller.deleteTeam('5', adminUser);
      expect(teamService.deleteTeam).toHaveBeenCalledWith(5, 1, adminUser.roles);
    });
  });

  describe('ShopNestController', () => {
    const shopService = {
      createShop: jest.fn(),
      findByTeamId: jest.fn(),
      findByTeamIdAndDistrict: jest.fn(),
      updateShop: jest.fn(),
      deleteShop: jest.fn(),
    } as any;
    const controller = new ShopNestController(shopService);

    beforeEach(() => jest.clearAllMocks());

    it('delegates soft archive query flag on DELETE /workschd/team/:teamId/shop/:id', async () => {
      shopService.deleteShop.mockResolvedValue(undefined);
      await controller.deleteShop('12', 'true', adminUser);
      expect(shopService.deleteShop).toHaveBeenCalledWith(12, { soft: true, actorId: 1 });
    });
  });

  describe('TaskNestController', () => {
    const taskService = {
      getAllTasks: jest.fn(),
      createTask: jest.fn(),
      updateTask: jest.fn(),
      deleteTask: jest.fn(),
    } as any;
    const controller = new TaskNestController(taskService);

    beforeEach(() => jest.clearAllMocks());

    it('forwards search, status, date range, and sort query params to getAllTasks', async () => {
      taskService.getAllTasks.mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 });
      await controller.getAllTasks({
        page: '1',
        size: '20',
        status: 'OPEN',
        search: '빈소',
        sort: 'start_asc',
      });
      expect(taskService.getAllTasks).toHaveBeenCalledWith({
        page: 1,
        size: 20,
        region: undefined,
        status: 'OPEN',
        search: '빈소',
        sort: 'start_asc',
        startDate: undefined,
        endDate: undefined,
      });
    });

    it('delegates DELETE /workschd/task/:id to deleteTask with actorId', async () => {
      taskService.deleteTask.mockResolvedValue(undefined);
      await controller.deleteTask('42', adminUser);
      expect(taskService.deleteTask).toHaveBeenCalledWith(42, 1);
    });
  });
});
