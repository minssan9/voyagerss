import { ownerPermissionsFor } from './owner-permissions';

describe('ownerPermissionsFor', () => {
  it('gives first accounts platform landing, hub, and dashboard only', () => {
    expect(
      ownerPermissionsFor({
        pageCodes: [],
        subscriptions: [],
        isSuperAdmin: false,
      }),
    ).toEqual(['platform_landing', 'platform_hub', 'platform_dashboard']);
  });

  it('gives subscribed regular users workschd_tasks without admin', () => {
    const perms = ownerPermissionsFor({
      pageCodes: ['workschd:page:task-list-mobile'],
      subscriptions: ['workschd'],
      accountRoles: ['USER'],
      isSuperAdmin: false,
    });
    expect(perms).toContain('workschd_tasks');
    expect(perms).toContain('platform_workschd');
    expect(perms).not.toContain('workschd_tasks_admin');
  });

  it('gives subscribed admins workschd_tasks_admin', () => {
    const perms = ownerPermissionsFor({
      pageCodes: ['workschd:page:task-manage'],
      subscriptions: ['workschd'],
      accountRoles: ['ADMIN'],
      isSuperAdmin: false,
    });
    expect(perms).toContain('workschd_tasks_admin');
  });

  it('does not grant workschd permissions from leftover page codes without a subscription', () => {
    const perms = ownerPermissionsFor({
      pageCodes: ['workschd:page:task-list-mobile', 'workschd:page:task-manage'],
      subscriptions: [],
      accountRoles: ['ADMIN'],
      isSuperAdmin: false,
    });
    expect(perms).not.toContain('workschd_tasks');
    expect(perms).not.toContain('workschd_tasks_admin');
  });

  it('gives super-admin subscription write', () => {
    const perms = ownerPermissionsFor({
      pageCodes: [],
      subscriptions: [],
      isSuperAdmin: true,
    });
    expect(perms).toContain('platform_subscription');
    expect(perms).toContain('platform_user_permission');
  });
});
