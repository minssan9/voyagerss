<template>
  <q-header :class="['app-header', $q.dark.isActive ? 'app-header--dark' : '']">
    <q-toolbar class="app-toolbar">
      <!-- Hamburger -->
      <q-btn
        flat round dense
        :icon="layoutStore.drawerRight ? 'close' : 'menu'"
        class="app-header__menu-btn"
        aria-keyshortcuts="F4"
        @click="layoutStore.toggleRightDrawer()"
      >
        <q-tooltip>{{ t('layout.sidebarShortcut') }}</q-tooltip>
      </q-btn>

      <!-- Brand -->
      <router-link :to="{ name: 'home' }" class="app-header__brand">
        Voyagerss
      </router-link>

      <q-space />

      <!-- Desktop module nav -->
      <nav class="app-header__module-nav">
        <router-link
          v-for="mod in moduleRoutes"
          :key="String(mod.name)"
          :to="{ name: mod.name }"
          :class="['module-link', { 'module-link--active': isModuleActive(mod.path as string) }]"
        >
          <q-icon :name="(mod.meta as any)?.icon" size="16px" class="q-mr-xs" />
          {{ formatRouteLabel(mod) }}
        </router-link>
      </nav>

      <!-- Desktop common nav -->
      <nav class="app-header__common-nav">
        <router-link
          v-for="route in filteredRoutes"
          :key="String(route.name)"
          :to="{ name: route.name }"
          class="common-link"
        >
          {{ formatRouteLabel(route) }}
        </router-link>
      </nav>

      <NotificationCenter v-if="showWorkschdNotifications" />

      <FeedbackFloatingButton v-if="userStore.user.accountId" inline />

      <q-btn
        flat round dense
        class="app-header__text-size-btn"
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
        flat round dense
        class="app-header__theme-btn"
        :icon="isDark ? 'light_mode' : 'dark_mode'"
        :aria-label="isDark ? t('common.lightMode') : t('common.darkMode')"
        @click="toggleDark"
      >
        <q-tooltip>{{ isDark ? t('common.lightMode') : t('common.darkMode') }}</q-tooltip>
      </q-btn>

      <!-- User button -->
      <q-btn flat round dense class="app-header__user-btn" @click="layoutStore.toggleRightDrawer()">
        <q-avatar size="22px" color="primary" text-color="white">
          <img v-if="userStore.user?.profileImageUrl" :src="userStore.user.profileImageUrl" />
          <q-icon v-else name="person" size="18px" />
        </q-avatar>
      </q-btn>
    </q-toolbar>
  </q-header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import type { RouteRecordNormalized } from 'vue-router'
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

<style scoped lang="scss">
.app-header {
  background: var(--voy-header-bg, rgba(255,255,255,0.85));
  border-bottom: 1px solid var(--voy-header-border, rgba(0,0,0,0.05));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: var(--voy-header-text, #1d1d1f);
  min-height: var(--voy-header-height, 44px);
  height: var(--voy-header-height, 44px);
  transition: background var(--voy-transition, 220ms), border-color var(--voy-transition, 220ms);

  &--dark {
    background: var(--voy-header-bg, rgba(26,26,26,0.9));
    color: var(--voy-text, #f5f5f7);
  }
}

.app-toolbar {
  min-height: var(--voy-header-height, 44px);
  height: var(--voy-header-height, 44px);
  padding: 0 10px;
  gap: 4px;
}

.app-header__menu-btn {
  color: var(--voy-header-text, #1d1d1f);
  opacity: 0.7;

  &:hover { opacity: 1; }
}

.app-header__brand {
  font-family: var(--voy-font);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--voy-primary, #0037EB);
  text-decoration: none;
  white-space: nowrap;
}

// Module nav (Aviation / WorkSchd / AIPR / Vision)
.app-header__module-nav {
  display: flex;
  align-items: center;
  gap: 4px;

  @media (max-width: 1023px) { display: none; }
}

.module-link {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--voy-radius-sm, 8px);
  font-size: 12px;
  font-weight: 500;
  color: var(--voy-text-secondary, #6e6e73);
  text-decoration: none;
  transition: background var(--voy-transition-fast, 150ms), color var(--voy-transition-fast, 150ms);

  &:hover {
    background: rgba(0, 55, 235, 0.06);
    color: var(--voy-primary, #0037EB);
  }

  &--active {
    background: rgba(0, 55, 235, 0.08);
    color: var(--voy-primary, #0037EB);
    font-weight: 600;
  }
}

// Common nav (Home, About, etc.)
.app-header__common-nav {
  display: flex;
  align-items: center;
  gap: 4px;

  @media (max-width: 1023px) { display: none; }
}

.common-link {
  padding: 2px 8px;
  border-radius: var(--voy-radius-sm, 8px);
  font-size: 12px;
  font-weight: 400;
  color: var(--voy-text-secondary, #6e6e73);
  text-decoration: none;
  transition: color var(--voy-transition-fast, 150ms), background var(--voy-transition-fast, 150ms);

  &:hover {
    background: rgba(0,0,0,0.04);
    color: var(--voy-text, #1d1d1f);
  }
}

.app-header__theme-btn {
  color: var(--voy-header-text, #1d1d1f);
  opacity: 0.7;

  &:hover { opacity: 1; }
}

.app-header__user-btn {
  margin-left: 4px;
}
</style>
