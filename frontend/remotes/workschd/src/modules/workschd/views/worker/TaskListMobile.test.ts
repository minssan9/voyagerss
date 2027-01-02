import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { mount, flushPromises } from '@vue/test-utils';
import { Quasar } from 'quasar';
import TaskListMobile from './TaskListMobile.vue';
import taskApi from '@/modules/workschd/api/api-task';
import { useUserStore } from '@/stores/common/store_user';

vi.mock('@/modules/workschd/api/api-task', () => ({
    default: {
        fetchTasksForWorker: vi.fn(),
        getUserTaskRequests: vi.fn(),
        cancelJoinRequest: vi.fn(),
        createTaskEmployeeRequest: vi.fn(),
        checkIn: vi.fn(),
        checkOut: vi.fn(),
        updateTask: vi.fn(),
        fetchTaskById: vi.fn(),
    }
}));

vi.mock('@/modules/workschd/components/WorkschdPage.vue', () => ({
    default: { name: 'WorkschdPage', template: '<div class="workschd-page"><slot name="actions" /><slot name="toolbar" /><slot /></div>' }
}));

vi.mock('@/modules/workschd/components/dialog/TaskDialog.vue', () => ({
    default: { name: 'TaskDialog', template: '<div class="task-dialog-mock"></div>' }
}));

vi.mock('@/modules/workschd/components/WorkAlertSetup.vue', () => ({
    default: { template: '<div />' },
}));

vi.mock('vue-router', async (importOriginal) => {
    const actual = await importOriginal<typeof import('vue-router')>();
    return {
        ...actual,
        useRoute: () => ({ query: {} }),
    };
});

vi.mock('vue-i18n', () => ({
    useI18n: () => ({
        t: (key: string) => key,
        locale: { value: 'ko' }
    }),
    createI18n: () => ({
        global: { t: (key: string) => key, locale: { value: 'ko' } },
        install: () => {}
    })
}));

describe('TaskListMobile.vue', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        const userStore = useUserStore();
        userStore.user.accountId = '2';
        userStore.user.accountRoles = [{ roleType: 'WORKER' }];
        userStore.rbacProfile = { permissions: [], isSuperAdmin: false, subscriptions: ['workschd'], modules: ['workschd'] } as any;
        vi.clearAllMocks();
        (taskApi.fetchTasksForWorker as any).mockResolvedValue({
            data: {
                content: [{
                    id: 1,
                    title: 'Funeral job',
                    description: '',
                    workerCount: 2,
                    startDateTime: '2026-12-21T08:00:00',
                    endDateTime: '2026-12-21T17:00:00',
                    status: 'SCHEDULED',
                    teamId: 1,
                    shopId: 1,
                    active: true,
                }],
                totalElements: 1,
                totalPages: 1,
            }
        });
        (taskApi.getUserTaskRequests as any).mockResolvedValue({
            data: {
                content: [{ id: 44, taskId: 1, accountId: 2, status: 'PENDING' }]
            }
        });
        (taskApi.cancelJoinRequest as any).mockResolvedValue({});
    });

    it('loads the worker join requests and can cancel a pending one', async () => {
        const wrapper = mount(TaskListMobile, {
            global: {
                plugins: [[Quasar, {}]],
                stubs: {
                    'router-link': true,
                }
            }
        });

        await flushPromises();

        expect(taskApi.getUserTaskRequests).toHaveBeenCalledWith(2);
        expect(wrapper.text()).toContain('taskList.cancelRequest');

        const cancelButton = wrapper.findAll('button').find(btn => btn.text().includes('taskList.cancelRequest'));
        expect(cancelButton).toBeTruthy();
        await cancelButton!.trigger('click');
        await flushPromises();
        expect(taskApi.cancelJoinRequest).toHaveBeenCalledTimes(1);

        expect(taskApi.cancelJoinRequest).toHaveBeenCalledWith(44);
    });

    it('renders empty state when no tasks are returned and detects overlapping shifts', async () => {
        (taskApi.fetchTasksForWorker as any).mockResolvedValueOnce({
            data: { content: [], totalElements: 0, totalPages: 1 }
        });
        (taskApi.getUserTaskRequests as any).mockResolvedValueOnce({
            data: { content: [] }
        });

        const emptyWrapper = mount(TaskListMobile, {
            global: {
                plugins: [[Quasar, {}]],
                stubs: { 'router-link': true }
            }
        });
        await flushPromises();
        expect(emptyWrapper.text()).toContain('taskList.empty');

        (taskApi.fetchTasksForWorker as any).mockResolvedValue({
            data: {
                content: [
                    {
                        id: 1,
                        title: 'Approved Shift',
                        workerCount: 2,
                        currentWorkerCount: 1,
                        startDateTime: '2026-12-21T09:00:00',
                        endDateTime: '2026-12-21T18:00:00',
                        status: 'OPEN',
                        teamId: 1,
                        shopId: 1,
                    },
                    {
                        id: 2,
                        title: 'Overlapping Open Shift',
                        workerCount: 2,
                        currentWorkerCount: 0,
                        startDateTime: '2026-12-21T12:00:00',
                        endDateTime: '2026-12-21T20:00:00',
                        status: 'OPEN',
                        teamId: 1,
                        shopId: 2,
                    }
                ],
                totalElements: 2,
                totalPages: 1,
            }
        });
        (taskApi.getUserTaskRequests as any).mockResolvedValue({
            data: {
                content: [{ id: 55, taskId: 1, accountId: 2, status: 'APPROVED' }]
            }
        });

        const conflictWrapper = mount(TaskListMobile, {
            global: {
                plugins: [[Quasar, {}]],
                stubs: { 'router-link': true }
            }
        });
        await flushPromises();
        expect(conflictWrapper.text()).toContain('taskList.conflictBadge');
    });

    it('records check-in and check-out immediately via one-tap buttons', async () => {
        (taskApi.fetchTasksForWorker as any).mockResolvedValue({
            data: {
                content: [{
                    id: 1,
                    title: 'Assigned Shift',
                    workerCount: 2,
                    currentWorkerCount: 1,
                    startDateTime: '2026-12-21T09:00:00',
                    endDateTime: '2026-12-21T18:00:00',
                    status: 'OPEN',
                    teamId: 1,
                    shopId: 1,
                }],
                totalElements: 1,
                totalPages: 1,
            }
        });
        (taskApi.getUserTaskRequests as any)
            .mockResolvedValueOnce({
                data: { content: [{ id: 88, taskId: 1, accountId: 2, status: 'APPROVED', joinedAt: null, leftAt: null }] }
            })
            .mockResolvedValueOnce({
                data: { content: [{ id: 88, taskId: 1, accountId: 2, status: 'APPROVED', joinedAt: '2026-12-21T09:05:00Z', leftAt: null }] }
            })
            .mockResolvedValueOnce({
                data: { content: [{ id: 88, taskId: 1, accountId: 2, status: 'APPROVED', joinedAt: '2026-12-21T09:05:00Z', leftAt: '2026-12-21T18:40:00Z' }] }
            });
        (taskApi.checkIn as any).mockResolvedValue({ data: { id: 88, joinedAt: '2026-12-21T09:05:00Z' } });
        (taskApi.checkOut as any).mockResolvedValue({ data: { id: 88, joinedAt: '2026-12-21T09:05:00Z', leftAt: '2026-12-21T18:40:00Z' } });

        const wrapper = mount(TaskListMobile, {
            global: {
                plugins: [[Quasar, {}]],
                stubs: { 'router-link': true }
            }
        });
        await flushPromises();

        await wrapper.find('[data-testid=worker-check-in-btn]').trigger('click');
        await flushPromises();
        expect(taskApi.checkIn).toHaveBeenCalledWith(88);

        await wrapper.find('[data-testid=worker-check-out-btn]').trigger('click');
        await flushPromises();
        expect(taskApi.checkOut).toHaveBeenCalledWith(88);
    });
});
