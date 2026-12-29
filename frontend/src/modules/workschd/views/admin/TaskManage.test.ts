import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import { Quasar, Screen } from 'quasar'
import TaskManage from './TaskManage.vue'
import apiTask from '@/modules/workschd/api/api-task'

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ replace: vi.fn().mockResolvedValue(undefined), push: vi.fn() }),
}))

vi.mock('@/modules/workschd/api/api-task', () => ({
  default: {
    fetchTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    approveJoinRequest: vi.fn(),
    rejectJoinRequest: vi.fn(),
    completeTask: vi.fn(),
    getTaskEmployees: vi.fn().mockResolvedValue({ data: [] }),
    createTaskEmployeeRequest: vi.fn(),
    assignEmployee: vi.fn(),
  }
}))

vi.mock('@/modules/workschd/api/api-team', () => ({
  default: {
    getTeams: vi.fn().mockResolvedValue({ data: { content: [{ id: 1, name: 'Seoul Team' }] } }),
    getTeamMembers: vi.fn().mockResolvedValue({ data: { content: [] } }),
  }
}))

vi.mock('@/modules/workschd/api/api-team-shop', () => ({
  default: {
    getShopsByTeamId: vi.fn().mockResolvedValue({ data: [{ id: 1, name: 'Incheon Hall' }] }),
  }
}))

vi.mock('@/modules/workschd/components/WorkschdPage.vue', () => ({
  default: {
    name: 'WorkschdPage',
    props: ['title', 'subtitle', 'testId'],
    template: '<div class="workschd-page"><h1>{{ title }}</h1><slot name="actions" /><slot /></div>'
  }
}))

vi.mock('@/modules/workschd/components/WorkAlertSetup.vue', () => ({
  default: {
    name: 'WorkAlertSetup',
    template: '<div class="work-alert-setup-stub" />'
  }
}))

vi.mock('@/modules/workschd/components/dialog/TaskDialog.vue', () => ({
  default: {
    name: 'TaskDialog',
    props: ['modelValue', 'task', 'initialMode', 'shops', 'requests', 'isSubmitting'],
    emits: ['add', 'submit', 'delete'],
    template: `
      <div class="task-dialog-mock" :data-mode="initialMode">
        <span class="req-count">{{ requests?.length || 0 }}</span>
        <button class="emit-add" @click="$emit('add', { title: 'New Task', workerCount: 2, status: 'OPEN', teamId: 1, shopId: 1 })">add</button>
        <button class="emit-update" @click="$emit('submit', { id: 1, title: 'Updated Task', workerCount: 3, status: 'OPEN', teamId: 1, shopId: 1 })">update</button>
        <button class="emit-delete" @click="$emit('delete', { id: 1, title: 'Test Task' })">delete</button>
      </div>
    `
  }
}))

vi.mock('@/stores/common/store_user', () => ({
  useUserStore: () => ({
    user: { accountId: '1', teamId: 1 }
  })
}))

vi.mock('@/modules/workschd/store/store_team', () => ({
  useTeamStore: () => ({
    shops: [{ id: 1, name: 'Shop 1' }],
    loadShops: vi.fn(),
    error: null
  })
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { value: 'ko' }
  }),
  createI18n: () => ({
    global: { t: (key: string) => key, locale: { value: 'ko' } },
    install: () => {}
  })
}))

describe('TaskManage.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()

    ;(apiTask.fetchTasks as any).mockResolvedValue({
      data: {
        content: [
          {
            id: 1,
            title: 'Test Task',
            status: 'OPEN',
            teamId: 1,
            shopId: 1,
            workerCount: 2,
            currentWorkerCount: 1,
            shop: { id: 1, name: 'Incheon Hall' },
            team: { id: 1, name: 'Seoul Team' }
          }
        ],
        totalElements: 1
      }
    })
    ;(apiTask.getTaskEmployees as any).mockResolvedValue({
      data: [{
        id: 9,
        taskId: 1,
        accountId: 2,
        status: 'PENDING',
        appliedAt: '2026-12-20T00:00:00.000Z',
        account: { username: 'worker' }
      }]
    })
    ;(apiTask.createTask as any).mockResolvedValue({ data: { id: 2 } })
    ;(apiTask.updateTask as any).mockResolvedValue({ data: { id: 1 } })
    ;(apiTask.deleteTask as any).mockResolvedValue({})
    window.innerWidth = 390
    window.dispatchEvent(new Event('resize'))
    Screen.lt.md = true
    Screen.lt.sm = true
  })

  it('renders mobile cards with nested shop name and loads tasks on mount', async () => {
    const wrapper = mount(TaskManage, {
      global: {
        stubs: {
          Pagination: true,
        }
      }
    })

    await flushPromises()
    expect(wrapper.text()).toContain('task.manage.pageTitle')
    expect(wrapper.text()).toContain('Test Task')
    expect(wrapper.text()).toContain('Incheon Hall')
    expect(apiTask.fetchTasks).toHaveBeenCalled()
  })

  it('loads pending join requests when a task card is clicked and supports CRUD actions', async () => {
    const wrapper = mount(TaskManage, {
      global: {
        stubs: {
          Pagination: true,
        }
      }
    })

    await flushPromises()
    await wrapper.get('.task-card').trigger('click')
    await flushPromises()

    expect(apiTask.getTaskEmployees).toHaveBeenCalledWith(1)
    expect(wrapper.get('.req-count').text()).toBe('1')

    await wrapper.get('.emit-add').trigger('click')
    await flushPromises()
    expect(apiTask.createTask).toHaveBeenCalled()

    await wrapper.get('.emit-update').trigger('click')
    await flushPromises()
    expect(apiTask.updateTask).toHaveBeenCalled()

    await wrapper.get('.emit-delete').trigger('click')
    await flushPromises()
    expect(apiTask.deleteTask).toHaveBeenCalledWith(1)
  })
})
