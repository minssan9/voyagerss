import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { mount, flushPromises } from '@vue/test-utils';
import { Quasar } from 'quasar';
import TaskManageMobile from './TaskManageMobile.vue';
import taskApi from '@/modules/workschd/api/api-task';

vi.mock('@/modules/workschd/api/api-task', () => ({
  default: {
    fetchTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    getTaskEmployees: vi.fn(),
    approveJoinRequest: vi.fn(),
    rejectJoinRequest: vi.fn(),
    completeTask: vi.fn(),
    assignEmployee: vi.fn(),
  },
}));

vi.mock('@/modules/workschd/api/api-team', () => ({
  default: {
    getTeamMembers: vi.fn().mockResolvedValue({ data: { content: [{ accountId: 8, username: 'helper' }] } }),
  },
}));

vi.mock('@/modules/workschd/components/WorkschdPage.vue', () => ({
  default: { name: 'WorkschdPage', template: '<div class="workschd-page"><slot name="actions" /><slot /></div>' },
}));

vi.mock('@/modules/workschd/components/dialog/TaskDialog.vue', () => ({
  default: {
    name: 'TaskDialog',
    props: ['modelValue', 'task', 'requests', 'teamMembers'],
    emits: ['approve', 'reject', 'complete', 'assign'],
    template: `
      <div class="task-dialog-mock">
        <button class="approve" @click="$emit('approve', pending)">approve</button>
        <button class="reject" @click="$emit('reject', pending)">reject</button>
        <button class="complete" @click="$emit('complete', task)">complete</button>
        <button class="assign" @click="$emit('assign', 8)">assign</button>
      </div>
    `,
    computed: {
      pending() {
        return this.requests?.[0] || { id: 9, taskId: 1, accountId: 2, status: 'PENDING' };
      },
    },
  },
}));

vi.mock('@/stores/common/store_user', () => ({
  useUserStore: () => ({
    user: { accountId: '1', teamId: 1 },
    isTeamLeader: true,
  }),
}));

vi.mock('@/modules/workschd/store/store_team', () => ({
  useTeamStore: () => ({
    shops: [{ id: 1, name: 'Shop 1' }],
    fetchShops: vi.fn(),
  }),
}));

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { value: 'ko' },
  }),
  createI18n: () => ({
    global: { t: (key: string) => key, locale: { value: 'ko' } },
    install: () => {},
  }),
}));

describe('TaskManageMobile.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    (taskApi.fetchTasks as any).mockResolvedValue({
      data: [{ id: 1, title: 'Night job', status: 'SCHEDULED', teamId: 1, workerCount: 2 }],
    });
    (taskApi.getTaskEmployees as any).mockResolvedValue({
      data: [{
        id: 9,
        taskId: 1,
        accountId: 2,
        status: 'PENDING',
        appliedAt: '2026-12-20T00:00:00.000Z',
        account: { username: 'worker' },
      }],
    });
    (taskApi.approveJoinRequest as any).mockResolvedValue({});
    (taskApi.rejectJoinRequest as any).mockResolvedValue({});
    (taskApi.completeTask as any).mockResolvedValue({});
    (taskApi.assignEmployee as any).mockResolvedValue({});
  });

  async function openTask(wrapper: ReturnType<typeof mount>) {
    await flushPromises();
    await wrapper.get('.q-item').trigger('click');
    await flushPromises();
  }

  it('approves, rejects, and completes from the mobile admin dialog', async () => {
    const wrapper = mount(TaskManageMobile, {
      global: {
        plugins: [[Quasar, {}]],
        stubs: {
          'q-btn': true,
          'q-list': { template: '<div><slot /></div>' },
          'q-item': { template: '<div class="q-item" @click="$emit(\'click\')"><slot /></div>' },
          'q-item-section': { template: '<div><slot /></div>' },
          'q-item-label': { template: '<div><slot /></div>' },
          'q-icon': true,
          'q-chip': true,
          'q-dialog': true,
          'q-card': true,
          'q-card-section': { template: '<div><slot /></div>' },
          'q-card-actions': { template: '<div><slot /></div>' },
          'q-form': true,
          'q-input': true,
          'q-select': true,
        },
      },
    });

    await openTask(wrapper);
    expect(taskApi.getTaskEmployees).toHaveBeenCalledWith(1);

    await wrapper.get('.approve').trigger('click');
    await flushPromises();
    expect(taskApi.approveJoinRequest).toHaveBeenCalled();

    await wrapper.get('.reject').trigger('click');
    await flushPromises();
    expect(taskApi.rejectJoinRequest).toHaveBeenCalled();

    await wrapper.get('.complete').trigger('click');
    await flushPromises();
    expect(taskApi.completeTask).toHaveBeenCalledWith(1);

    await wrapper.get('.assign').trigger('click');
    await flushPromises();
    expect(taskApi.assignEmployee).toHaveBeenCalledWith(1, 8);
  });
});
