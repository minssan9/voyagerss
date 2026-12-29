import { RouteRecordRaw } from 'vue-router';
import { useUserStore } from '@/stores/common/store_user';

const workschdAccess = {
    requiresAuth: true,
    loginPath: '/login?service=workschd',
    requiresModule: 'workschd',
} as const;

function resolveWorkschdAdminLanding() {
    const userStore = useUserStore();
    const isAdmin = Boolean(
        userStore.rbacProfile?.isSuperAdmin
        || userStore.user?.accountRoles?.some((r: any) => r.roleType === 'ADMIN' || r.roleType === 'SUPER_ADMIN'),
    );
    return { name: isAdmin ? 'AdminDashboard' : 'TeamManage' };
}

const routes: RouteRecordRaw[] = [
    {
        path: '/workschd',
        name: 'Workschd',
        component: () => import('@/layout/RouteView.vue'),
        meta: { icon: 'business_center', project: 'workschd', requiresAuth: true, loginPath: '/login', ownerPermission: 'platform_hub' },
        redirect: { name: 'workschd-home' },
        children: [
            {
                path: '',
                name: 'workschd-home',
                component: () => import('@/modules/workschd/views/main/Home.vue'),
                meta: { icon: 'home', titleKey: 'routes.workschdHome', requiresAuth: true, loginPath: '/login', integrated: true, ownerPermission: 'platform_hub' }
            },
            {
                path: 'team/join/:token',
                name: 'TeamJoin',
                component: () => import('@/modules/workschd/views/team/TeamJoin.vue'),
                meta: { icon: 'group_add', hidden: true, ...workschdAccess }
            },
            {
                path: 'admin',
                redirect: resolveWorkschdAdminLanding,
                meta: { hidden: true }
            },
            {
                path: 'admin/team',
                name: 'TeamManage',
                component: () => import('@/modules/workschd/views/admin/TeamManage.vue'),
                meta: {
                    icon: 'manage_accounts',
                    titleKey: 'routes.teamManage',
                    surface: 'admin',
                    ...workschdAccess,
                    roles: ['ADMIN', 'TEAM_LEADER', 'SUPER_ADMIN']
                }
            },
            {
                path: 'admin/shops',
                name: 'ShopManage',
                component: () => import('@/modules/workschd/views/admin/ShopManage.vue'),
                meta: {
                    icon: 'store',
                    titleKey: 'routes.shopManage',
                    surface: 'admin',
                    ...workschdAccess,
                    roles: ['ADMIN', 'TEAM_LEADER', 'SUPER_ADMIN']
                }
            },
            {
                path: 'admin/tasks',
                name: 'TaskManage',
                component: () => import('@/modules/workschd/views/admin/TaskManage.vue'),
                meta: {
                    icon: 'list',
                    titleKey: 'routes.taskManage',
                    surface: 'admin',
                    ...workschdAccess,
                    roles: ['ADMIN', 'TEAM_LEADER', 'SUPER_ADMIN'],
                    ownerPermission: 'workschd_tasks_admin'
                }
            },
            {
                path: 'admin/tasks/mobile',
                redirect: { name: 'TaskManage' },
                meta: { hidden: true }
            },
            {
                path: 'm/tasks',
                name: 'TaskListMobile',
                component: () => import('@/modules/workschd/views/worker/TaskListMobile.vue'),
                meta: {
                    icon: 'work',
                    titleKey: 'routes.myTasks',
                    surface: 'worker',
                    mobile: true,
                    ...workschdAccess,
                    workerNav: true,
                    ownerPermission: 'workschd_tasks',
                    roles: ['ADMIN', 'TEAM_LEADER', 'MEMBER', 'WORKER', 'HELPER', 'USER', 'ROLE_USER', 'SUPER_ADMIN']
                }
            },
            {
                path: 'settlement',
                name: 'WorkschdSettlement',
                component: () => import('@/modules/workschd/views/Settlement.vue'),
                meta: {
                    icon: 'payments',
                    titleKey: 'routes.settlement',
                    surface: 'worker',
                    mobile: true,
                    ...workschdAccess,
                    workerNav: true,
                    ownerPermission: 'workschd_tasks',
                    roles: ['ADMIN', 'TEAM_LEADER', 'MEMBER', 'WORKER', 'HELPER', 'USER', 'ROLE_USER', 'SUPER_ADMIN', 'MANAGER']
                }
            },
            {
                path: 'm/board',
                name: 'FuneralBoard',
                component: () => import('@/modules/workschd/views/worker/FuneralBoardView.vue'),
                meta: {
                    icon: 'event_note',
                    titleKey: 'routes.funeralBoard',
                    surface: 'worker',
                    mobile: true,
                    ...workschdAccess,
                    workerNav: true,
                    ownerPermission: 'workschd_funeral'
                }
            },
            {
                path: 'admin/dashboard',
                name: 'AdminDashboard',
                component: () => import('@/modules/workschd/views/admin/AdminDashboard.vue'),
                meta: {
                    icon: 'dashboard',
                    titleKey: 'routes.adminDashboard',
                    surface: 'admin',
                    ...workschdAccess,
                    roles: ['ADMIN', 'SUPER_ADMIN']
                }
            },
            {
                path: 'admin/config',
                redirect: '/admin/config',
                meta: { hidden: true }
            },
            {
                path: 'admin/rbac/:pathMatch(.*)*',
                redirect: (to) => `/admin/rbac/${Array.isArray(to.params.pathMatch) ? to.params.pathMatch.join('/') : (to.params.pathMatch || 'roles')}`,
                meta: { hidden: true }
            },
            {
                path: 'admin/rbac',
                redirect: '/admin/rbac/roles',
                meta: { hidden: true }
            },
            {
                path: 'admin/settings',
                name: 'WorkschdSettings',
                component: () => import('@/modules/workschd/views/admin/WorkschdSettings.vue'),
                meta: {
                    icon: 'tune',
                    titleKey: 'routes.workschdSettings',
                    surface: 'admin',
                    ...workschdAccess,
                    roles: ['ADMIN', 'SUPER_ADMIN']
                }
            },
            {
                path: 'task/list-mobile',
                redirect: { name: 'TaskListMobile' },
                meta: { hidden: true }
            },
            {
                path: 'funeral-board',
                redirect: { name: 'FuneralBoard' },
                meta: { hidden: true }
            },
            {
                path: 'team/manage',
                redirect: { name: 'TeamManage' },
                meta: { hidden: true }
            },
            {
                path: 'task/manage',
                redirect: { name: 'TaskManage' },
                meta: { hidden: true }
            },
            {
                path: 'task/manage-mobile',
                redirect: { name: 'TaskManage' },
                meta: { hidden: true }
            },
            {
                path: 'auth/callback',
                name: 'WorkschdAuthCallback',
                component: () => import('@/views/common/auth/AuthCallback.vue'),
                meta: { hidden: true }
            }
        ]
    }
]

export default routes
