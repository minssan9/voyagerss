import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import { Screen } from 'quasar'
import TaskDialog from './TaskDialog.vue'

vi.mock('leaflet', () => ({
  default: {
    map: vi.fn(() => ({ setView: vi.fn().mockReturnThis(), remove: vi.fn(), invalidateSize: vi.fn() })),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    marker: vi.fn(() => ({ addTo: vi.fn().mockReturnThis(), setLatLng: vi.fn(), bindPopup: vi.fn().mockReturnThis(), openPopup: vi.fn() })),
  }
}))

vi.mock('@/modules/workschd/components/grid/TaskEmployeeGrid.vue', () => ({
  default: { name: 'TaskEmployeeGrid', template: '<div class="emp-grid-stub" />' }
}))

vi.mock('@/stores/common/store_user', () => ({
  useUserStore: () => ({
    user: { accountId: '1', teamId: 1 },
    isTeamLeader: true,
    isManager: true,
    rbacProfile: { isSuperAdmin: true, permissions: ['workschd_tasks_admin'] },
  })
}))

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (k: string) => k, locale: { value: 'ko' } }),
  createI18n: () => ({ global: { t: (k: string) => k, locale: { value: 'ko' } }, install: () => {} }),
}))

describe('TaskDialog.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    Screen.lt.sm = true
  })

  it('mounts safely when closed with null task (no TDZ error)', () => {
    const wrapper = mount(TaskDialog, {
      props: {
        modelValue: false,
        task: null,
        teams: [{ id: 1, name: 'Team A' }],
        shops: [{ id: 11, name: 'Shop 1' }],
      },
      global: {
        stubs: { teleport: true },
      },
    })
    expect(wrapper.exists()).toBe(true)
  })

  it('submits add payload preserving startDateTime/endDateTime and string status', async () => {
    const wrapper = mount(TaskDialog, {
      props: {
        modelValue: true,
        task: {
          title: 'Morning Shift',
          description: 'Hall 1',
          workerCount: 2,
          startDateTime: '2026-12-29T09:00',
          endDateTime: '2026-12-29T18:00',
          status: 'OPEN',
          teamId: 1,
          shopId: 11,
          active: true,
        },
        initialMode: 'add',
        teams: [{ id: 1, name: 'Team A' }],
        shops: [{ id: 11, name: 'Shop 1' }],
      },
      global: {
        stubs: {
          QDialog: { template: '<div class="q-dialog-stub"><slot /></div>' },
          QMenu: { template: '<div />', methods: { updatePosition() {} } },
          teleport: true,
        },
      },
    })

    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const emitted = wrapper.emitted('add')
    expect(emitted).toBeTruthy()
    expect(emitted![0][0]).toMatchObject({
      title: 'Morning Shift',
      startDateTime: '2026-12-29T09:00',
      endDateTime: '2026-12-29T18:00',
      status: 'OPEN',
      teamId: 1,
      shopId: 11,
    })
  })

  it('keeps typed start/end on submit in add mode', async () => {
    const wrapper = mount(TaskDialog, {
      props: {
        modelValue: true,
        task: null,
        shops: [{ id: 1, name: 'Test shop' }],
      },
      global: {
        stubs: {
          QDialog: { template: '<div class="q-dialog-stub"><slot /></div>' },
          QMenu: { template: '<div />', methods: { updatePosition() {} } },
          teleport: true,
        },
      },
    })
    await flushPromises()

    const qInputs = wrapper.findAllComponents({ name: 'QInput' })
    const dateInputs = qInputs.filter((c) => c.props('type') === 'datetime-local')
    expect(dateInputs.length).toBeGreaterThanOrEqual(2)
    await dateInputs[0].setValue('2026-12-01T09:15')
    await dateInputs[1].setValue('2026-12-01T18:45')

    const titleInput = qInputs.find((c) => String(c.props('label') || '').includes('task.title'))
    await titleInput?.setValue('Test job')

    const shopSelect = wrapper.findComponent({ name: 'QSelect' })
    await shopSelect.setValue(1)

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const emitted = wrapper.emitted('add')
    expect(emitted).toBeTruthy()
    const payload = emitted![0][0] as { startDateTime: string; endDateTime: string }
    expect(payload.startDateTime).toBe('2026-12-01T09:15')
    expect(payload.endDateTime).toBe('2026-12-01T18:45')
  })

  it('shows overlap warning when existingTasks conflict at the same shop and applies shift preset', async () => {
    const wrapper = mount(TaskDialog, {
      props: {
        modelValue: true,
        task: {
          title: 'Afternoon Shift',
          workerCount: 2,
          startDateTime: '2026-12-29T10:00',
          endDateTime: '2026-12-29T16:00',
          status: 'OPEN',
          teamId: 1,
          shopId: 11,
          active: true,
        },
        initialMode: 'add',
        teams: [{ id: 1, name: 'Team A' }],
        shops: [{ id: 11, name: 'Shop 1' }],
        existingTasks: [
          {
            id: 50,
            title: 'Existing Morning Shift',
            workerCount: 2,
            startDateTime: '2026-12-29T09:00',
            endDateTime: '2026-12-29T18:00',
            status: 'OPEN',
            teamId: 1,
            shopId: 11,
          } as any,
        ],
      },
      global: {
        stubs: {
          QDialog: { template: '<div class="q-dialog-stub"><slot /></div>' },
          QMenu: { template: '<div />', methods: { updatePosition() {} } },
          teleport: true,
        },
      },
    })

    await flushPromises()
    expect(wrapper.find('.workschd-conflict-banner').exists()).toBe(true)
    expect(wrapper.text()).toContain('task.dialog.overlapWarningTitle')

    const nightBtn = wrapper.findAll('button').find((b) => b.text().includes('task.dialog.presetNight'))
    expect(nightBtn).toBeTruthy()
    await nightBtn!.trigger('click')
    await flushPromises()

    expect(wrapper.find('.workschd-conflict-banner').exists()).toBe(false)
  })
})
