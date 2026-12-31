<template>
  <q-header :class="['app-header', $q.dark.isActive ? 'app-header--dark' : '']">
    <q-toolbar class="app-toolbar app-header__inner">
      <router-link :to="{ name: 'home' }" class="app-header__brand">
        Voyagerss
      </router-link>

      <nav class="app-header__module-nav">
        <router-link
          v-for="mod in moduleRoutes"
          :key="String(mod.name)"
          :to="{ name: mod.name }"
          :class="['app-header__nav-link', 'module-link', { 'module-link--active': isModuleActive(mod.path as string) }]"
        >
          {{ formatRouteLabel(mod) }}
        </router-link>
      </nav>

      <nav class="app-header__common-nav">
        <router-link
          v-for="route in filteredRoutes"
          :key="String(route.name)"
          :to="{ name: route.name }"
          class="app-header__nav-link common-link"
        >
          {{ formatRouteLabel(route) }}
        </router-link>
      </nav>

      <q-space />

      <div class="app-header__actions">
        <NotificationCenter v-if="showWorkschdNotifications" />

        <FeedbackFloatingButton v-if="userStore.user.accountId" inline class="app-header__feedback-btn" />

        <q-btn
          flat
          round
          dense
          class="app-header__icon-btn app-header__text-size-btn"
          icon="format_size"
          :aria-label="t('common.textSize.label')"
        >
          <q-menu anchor="bottom right" self="top right">
            <q-list dense class="app-header__text-size-menu">
              <q-item
                v-for="opt in textSizeMenuOptions"
                :key="opt.key"
                clickable
                v-close-popup
                @click="setTextSize(opt.key)"
              >
                <q-item-section>{{ t(opt.labelKey) }}</q-item-section>
                <q-item-section side v-if="textSizeLevel === opt.key">
                  <q-icon name="check" size="16px" />
                </q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>

        <q-btn
          flat
          round
          dense
          class="app-header__icon-btn app-header__theme-btn"
          :icon="isDark ? 'light_mode' : 'dark_mode'"
          :aria-label="isDark ? t('common.lightMode') : t('common.darkMode')"
          @click="toggleDark"
        >
          <q-tooltip>{{ isDark ? t('common.lightMode') : t('common.darkMode') }}</q-tooltip>
        </q-btn>

        <router-link
          v-if="!isLoggedIn"
          :to="accountLink.to"
          class="app-header__account-pill"
          data-testid="app-header-account"
        >
          {{ accountLink.label }}
        </router-link>

        <q-btn
          v-else
          flat
          round
          dense
          class="app-header__user-btn"
          data-testid="app-header-account"
          @click="layoutStore.toggleRightDrawer()"
        >
          <q-avatar size="28px" color="primary" text-color="white">
            <img v-if="userStore.user?.profileImageUrl" :src="userStore.user.profileImageUrl" />
            <q-icon v-else name="person" size="18px" />
          </q-avatar>
        </q-btn>

        <button
          type="button"
          class="app-header__burger"
          :class="{ 'is-open': layoutStore.drawerRight }"
          data-testid="app-header-burger"
          aria-keyshortcuts="F4"
          :aria-expanded="layoutStore.drawerRight"
          :aria-label="t('layout.sidebarShortcut')"
          :title="t('layout.sidebarShortcut')"
          @click="layoutStore.toggleRightDrawer()"
        >
          <span /><span />
        </button>
      </div>
    </q-toolbar>
  </q-header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import type { RouteRecordNormalized } from 'vue-router'
import Cookies from 'js-cookie'
import { useLayoutStore } from '@/stores/common/store_layout'
import { useUserStore } from '@/stores/common/store_user'
import { useRoute, useRouter } from 'vue-router'
import { useDarkMode } from '@/composables/useDarkMode'
import { useTextSize } from '@/composables/useTextSize'
import * as moduleAccess from '@/utils/module-access'
import NotificationCenter from '@/components/workschd/notification/NotificationCenter.vue'
import FeedbackFloatingButton from '@/components/feedback/FeedbackFloatingButton.vue'

const { t } = useI18n()
const $q          = useQuasar()
const layoutStore = useLayoutStore()
const userStore   = useUserStore()
const route       = useRoute()
const router      = useRouter()
const { isDark, toggleDark } = useDarkMode()
const { level: textSizeLevel, setLevel: setTextSize, menuOptions: textSizeMenuOptions } = useTextSize()

const isLoggedIn = computed(() =>
  Boolean(userStore.user.accountId || userStore.user.identityUserId || userStore.accessToken || Cookies.get('accessToken')),
)

const accountLink = computed(() =>
  isLoggedIn.value
    ? { to: '/workschd', label: t('consulting.nav.myPlatform') }
    : { to: { path: '/login', query: { redirect: '/workschd' } }, label: t('consulting.nav.login') },
)

const showWorkschdNotifications = computed(() =>
  moduleAccess.canAccessModule(
    {
      isWorker: userStore.isWorker,
      rbacProfile: userStore.rbacProfile,
    },
    'workschd',
  )
)

const filteredRoutes = computed(() => {
  const excludedNames = [
    'PrivacyPolicy', 'Terms', 'login', 'redirect', 'Signup',
    'AccountProfile', 'AccountSchedule', 'Unauthorized', 'Forbidden',
    'NotFound', 'Aviation', 'Workschd', 'Aipr', 'Vision', 'Invest', 'Admin', 'Dashboard',
    'WorkschdLogin', 'WorkschdSignup', 'AuthCallback', 'platform'
  ]
  return router.options.routes
    .filter((r: any) => {
      if (excludedNames.includes(r.name as string) || r.hidden || r.meta?.hidden) return false
      if (r.meta?.superAdminOnly && !userStore.rbacProfile?.isSuperAdmin) return false
      return true
    })
    .slice(0, 3)
})

const MODULE_ROUTE_CODES: Record<string, string> = {
  Aviation: 'aviation',
  Workschd: 'workschd',
  Aipr: 'aipr',
  Vision: 'vision',
  Invest: 'invest'
}

function canAccessModule(moduleCode: string): boolean {
  return moduleAccess.canAccessModule(
    {
      isWorker: userStore.isWorker,
      rbacProfile: userStore.rbacProfile,
    },
    moduleCode,
  )
}

const moduleRoutes = computed(() => {
  const moduleNames = ['Aviation', 'Workschd', 'Aipr', 'Vision', 'Invest']
  const isAdmin = Boolean(userStore.user?.accountRoles?.some((ar: any) => ar.roleType === 'ADMIN'))
  return router.options.routes.filter((r: any) => {
    if (r.name === 'Admin') return Boolean(userStore.rbacProfile?.isSuperAdmin || isAdmin)
    if (!moduleNames.includes(r.name as string)) return false
    const code = MODULE_ROUTE_CODES[r.name as string]
    return code ? canAccessModule(code) : false
  })
})

function isModuleActive(modulePath: string) {
  return route.path.startsWith(modulePath)
}

const MODULE_LABEL_KEYS: Record<string, string> = {
  Aviation: 'modules.aviation',
  Workschd: 'modules.workschd',
  Aipr: 'modules.aipr',
  Vision: 'modules.vision',
  Invest: 'modules.invest',
}

function formatRouteLabel(routeRecord: RouteRecordNormalized) {
  const titleKey = routeRecord.meta?.titleKey
  if (typeof titleKey === 'string') return t(titleKey)
  const name = routeRecord.name
  if (!name) return ''
  const str = String(name)
  const moduleLabelKey = MODULE_LABEL_KEYS[str]
  if (moduleLabelKey) return t(moduleLabelKey)
  return str.replace(/([A-Z])/g, ' $1').trim().replace(/^./, s => s.toUpperCase())
}
</script>