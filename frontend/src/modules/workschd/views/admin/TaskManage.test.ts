import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { mount } from '@vue/test-utils';
import { Quasar } from 'quasar';
import TaskManage from './TaskManage.vue';
import apiTask from '@/modules/workschd/api/api-task';

// Mock API
vi.mock('@/modules/workschd/api/api-task', () => ({
    default: {
        fetchTasks: vi.fn(),
        createTask: vi.fn(),
        updateTask: vi.fn(),
        approveJoinRequest: vi.fn(),
        rejectJoinRequest: vi.fn(),
        completeTask: vi.fn(),
        getTaskEmployees: vi.fn().mockResolvedValue({ data: [] }),
        createTaskEmployeeRequest: vi.fn(),
        assignEmployee: vi.fn(),
    }
}));

vi.mock('@/modules/workschd/api/api-team', () => ({
    default: {
        getTeamMembers: vi.fn().mockResolvedValue({ data: { content: [] } }),
    }
}));

// Mock GridDefault component
vi.mock('@/components/grid/GridDefault.vue', () => ({
    default: {
        name: 'GridDefault',
        template: '<button class="grid-row" @click="$emit(\'row-clicked\', { data: { id: 1, title: \'Test Task\' } })">row</button>',
        emits: ['row-clicked', 'grid-ready']
    }
}));

// Mock TaskDialog
vi.mock('@/modules/workschd/components/dialog/TaskDialog.vue', () => ({
    default: {
        name: 'TaskDialog',
        template: '<div class="task-dialog-mock"></div>',
        props: ['modelValue', 'task', 'shops', 'requests', 'isSubmitting']
    }
}));

// Mock TaskEmployeeGrid
vi.mock('@/modules/workschd/components/grid/TaskEmployeeGrid.vue', () => ({
    default: {
        name: 'TaskEmployeeGrid',
        template: '<div class="task-employee-grid-mock"></div>'
    }
}));

// Mock stores
vi.mock('@/stores/common/store_user', () => ({
    useUserStore: () => ({
        user: { accountId: '1', teamId: 1 }
    })
}));

vi.mock('@/modules/workschd/store/store_team', () => ({
    useTeamStore: () => ({
        shops: [{ id: 1, name: 'Shop 1' }],
        loadShops: vi.fn(),
        error: null
    })
}));

// Mock i18n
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

describe('TaskManage.vue', () => {
    beforeEach(() => {
        setActivePinia(createPinia());
        vi.clearAllMocks();

        // Setup success response for fetchTasks
        (apiTask.fetchTasks as any).mockResolvedValue({
            data: [
                { id: 1, title: 'Test Task', status: 'OPEN', teamId: 1, shopId: 1 }
            ]
        });
        (apiTask.getTaskEmployees as any).mockResolvedValue({
            data: [{
                id: 9,
                taskId: 1,
                accountId: 2,
                status: 'PENDING',
                appliedAt: '2026-12-20T00:00:00.000Z',
                account: { username: 'worker' }
            }]
        });
    });

    it('renders correctly and loads data on mount', async () => {
        const wrapper = mount(TaskManage, {
            global: {
                plugins: [[Quasar, {}]],
                stubs: {
                    'GridDefault': true,
                    'TaskDialog': true,
                    'TaskEmployeeGrid': true,
                    'q-layout': { template: '<div class="q-layout"><slot /></div>' },
                    'q-page-container': { template: '<div class="q-page-container"><slot /></div>' },
                    'q-page': { template: '<div class="q-page"><slot /></div>' },
                    'q-btn': true,
                    'q-btn-toggle': true,
                    'q-banner': true,
                    'q-icon': true,
                    'q-card': true,
                    'q-item': true,
                    'q-item-section': true,
                    'q-list': true,
                    'q-chip': true,
                    'q-dialog': true
                }
            }
        });

        expect(wrapper.text()).toContain('task.manage.pageTitle');
        expect(apiTask.fetchTasks).toHaveBeenCalled();
    });

    it('loads pending join requests when a task row is opened', async () => {
        const wrapper = mount(TaskManage, {
            global: {
                plugins: [[Quasar, {}]],
                stubs: {
                    'TaskDialog': {
                        name: 'TaskDialog',
                        props: ['modelValue', 'task', 'shops', 'requests', 'isSubmitting'],
                        template: '<div class="task-dialog-mock">{{ requests?.length || 0 }}</div>'
                    },
                    'TaskEmployeeGrid': true,
                    'q-layout': { template: '<div class="q-layout"><slot /></div>' },
                    'q-page-container': { template: '<div class="q-page-container"><slot /></div>' },
                    'q-page': { template: '<div class="q-page"><slot /></div>' },
                    'q-btn': true,
                    'q-btn-toggle': true,
                    'q-banner': true,
                    'q-icon': true,
                    'q-card': true,
                    'q-item': true,
                    'q-item-section': true,
                    'q-list': true,
                    'q-chip': true,
                    'q-dialog': true
                }
            }
        });

        await wrapper.get('.grid-row').trigger('click');
        await wrapper.vm.$nextTick();
        await Promise.resolve();

        expect(apiTask.getTaskEmployees).toHaveBeenCalledWith(1);
        expect(wrapper.get('.task-dialog-mock').text()).toBe('1');
    });
});
