import { ROLES_KEY } from '../decorators/roles.decorator';
import { TaskNestController } from './task.controller';

jest.mock('../services/TaskService', () => ({
  TaskService: jest.fn().mockImplementation(() => ({})),
}));

describe('TaskNestController role gates', () => {
  it('lets USER and HELPER submit a join request', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, TaskNestController.prototype.createJoinRequest);
    expect(roles).toEqual(expect.arrayContaining(['USER', 'HELPER']));
  });

  it('lets workers and admins load task employees', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, TaskNestController.prototype.getTaskEmployees);
    expect(roles).toEqual(expect.arrayContaining(['USER', 'ADMIN', 'TEAM_LEADER']));
  });

  it('lets admin roles approve, reject, complete, and assign', () => {
    for (const method of ['approveJoinRequest', 'rejectJoinRequest', 'completeTask', 'assignEmployee'] as const) {
      const roles = Reflect.getMetadata(ROLES_KEY, TaskNestController.prototype[method]);
      expect(roles).toEqual(expect.arrayContaining(['ADMIN', 'TEAM_LEADER']));
      expect(roles).not.toContain('USER');
      expect(roles).not.toContain('HELPER');
    }
  });
});
