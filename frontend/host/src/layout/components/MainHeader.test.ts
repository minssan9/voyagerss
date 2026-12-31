import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { QLayout } from 'quasar'
import MainHeader from './MainHeader.vue'

const MainHeaderHarness = defineComponent({
  components: { QLayout, MainHeader },
  template: '<q-layout view="hHh lpR lFr"><MainHeader /></q-layout>',
})
import { useLayoutStore } from '@/stores/common/store_layout'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}))

vi.mock('js-cookie', () => ({
  default: {
    get: vi.fn(() => undefined),
  },
}))

vi.mock('@/composables/useDarkMode', () => ({
  useDarkMode: () => ({
    isDark: { value: false },
    toggleDark: vi.fn(),
  }),
}))

vi.mock('@/composables/useTextSize', () => ({
  useTextSize: () => ({
    level: { value: 'md' },
    setLevel: vi.fn(),
    menuOptions: [{ key: 'md', labelKey: 'common.textSize.md' }],
  }),
}))

const mockState = vi.hoisted(() => ({
  canAccessWorkschd: false,
  user: { accountId: null as number | null, accountRoles: null as any, profileImageUrl: '' },
  accessToken: null as string | null,
}))

vi.mock('@/utils/module-access', () => ({
  canAccessModule: () => mockState.canAccessWorkschd,
}))

vi.mock('@/stores/common/store_user', () => ({
  useUserStore: () => ({
    user: mockState.user,
    isWorker: false,
    rbacProfile: null,
    accessToken: mockState.accessToken,
  }),
}))

vi.mock('@/components/workschd/notification/NotificationCenter.vue', () => ({
  default: { name: 'NotificationCenter', template: '<div class="notification-center-stub" />' },
}))

vi.mock('@/components/feedback/FeedbackFloatingButton.vue', () => ({
  default: { name: 'FeedbackFloatingButton', template: '<div class="feedback-stub" />' },
}))

const mockRoutes = [
  { name: 'home', path: '/', meta: { titleKey: 'nav.home' } },
  { name: 'About', path: '/about', meta: { titleKey: 'nav.about' } },
  { name: 'Aviation', path: '/aviation', meta: { icon: 'flight' } },
  { name: 'Workschd', path: '/workschd', meta: { icon: 'schedule' } },
]

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/', name: 'home' }),
  useRouter: () => ({
    options: { routes: mockRoutes },
  }),
}))

vi.mock('quasar', async (importOriginal) => {
  const actual = await importOriginal<typeof import('quasar')>()
  return {
    ...actual,
    useQuasar: () => ({
      dark: { isActive: false, set: vi.fn() },
    }),
  }
})

describe('MainHeader.vue', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    mockState.canAccessWorkschd = false
    mockState.user = { accountId: null, accountRoles: null, profileImageUrl: '' }
    mockState.accessToken = null
  })

  it('places the hamburger after the brand and exposes login when logged out', () => {
    const wrapper = mount(MainHeaderHarness, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a class="router-link-stub" :href="typeof to === \'string\' ? to : \'#\'"><slot /></a>',
          },
        },
      },
    })

    const header = wrapper.findComponent(MainHeader)
    const brand = header.find('.app-header__brand')
    const burger = header.find('[data-testid="app-header-burger"]')
    const account = header.find('[data-testid="app-header-account"]')

    expect(brand.exists()).toBe(true)
    expect(burger.exists()).toBe(true)
    expect(account.exists()).toBe(true)
    expect(account.classes()).toContain('app-header__account-pill')
    expect(brand.element.compareDocumentPosition(burger.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    const store = useLayoutStore()
    burger.trigger('click')
    expect(store.drawerRight).toBe(true)
  })

  it('marks the inline feedback button for narrow mobile hiding while keeping notifications, account, and burger', () => {
    mockState.canAccessWorkschd = true
    mockState.user = { accountId: 42, accountRoles: [{ roleType: 'ADMIN' }], profileImageUrl: '' }
    mockState.accessToken = 'token'

    const wrapper = mount(MainHeaderHarness, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a class="router-link-stub" :href="typeof to === \'string\' ? to : \'#\'"><slot /></a>',
          },
        },
      },
    })

    const header = wrapper.findComponent(MainHeader)
    expect(header.find('.notification-center-stub').exists()).toBe(true)
    expect(header.find('.feedback-stub.app-header__feedback-btn').exists()).toBe(true)
    expect(header.find('[data-testid="app-header-account"]').classes()).toContain('app-header__user-btn')
    expect(header.find('[data-testid="app-header-burger"]').exists()).toBe(true)
  })
})