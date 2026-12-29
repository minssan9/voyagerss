<template>
  <q-page class="workschd-page" :data-testid="testId">
    <div class="workschd-page__inner">
      <nav
        v-if="showAdminNav"
        class="workschd-admin-nav"
        :aria-label="t('admin.quickNav')"
      >
        <router-link
          v-for="item in adminNavItems"
          :key="item.name"
          :to="{ name: item.name }"
          class="workschd-admin-nav__item"
          :class="{ 'workschd-admin-nav__item--active': isNavActive(item) }"
          :aria-current="isNavActive(item) ? 'page' : undefined"
        >
          <q-icon :name="item.icon" size="18px" aria-hidden="true" />
          <span>{{ t(item.labelKey) }}</span>
        </router-link>
      </nav>

      <header class="workschd-page__header">
        <div class="workschd-page__heading">
          <h1 class="workschd-page__title">{{ title }}</h1>
          <p v-if="subtitle" class="workschd-page__subtitle">{{ subtitle }}</p>
        </div>
        <div class="workschd-page__actions">
          <slot name="actions" />
          <div id="workschd-page-actions" />
        </div>
        <div class="workschd-page__toolbar">
          <WorkschdScopeBar v-if="!hideScope" />
          <slot name="toolbar" />
          <div id="workschd-page-toolbar" />
        </div>
      </header>
      <div class="workschd-page__body" :class="bodyClass">
        <slot />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useUserStore } from '@/stores/common/store_user'
import WorkschdScopeBar from './WorkschdScopeBar.vue'

defineProps<{
  title: string
  subtitle?: string
  testId?: string
  bodyClass?: string
  hideScope?: boolean
}>()

const { t } = useI18n()
const route = useRoute()
const userStore = useUserStore()

interface AdminNavItem {
  name: string
  matchNames: string[]
  icon: string
  labelKey: string
  adminOnly?: boolean
}

const ALL_ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { name: 'AdminDashboard', matchNames: ['AdminDashboard'], icon: 'dashboard', labelKey: 'routes.adminDashboard', adminOnly: true },
  { name: 'TeamManage', matchNames: ['TeamManage'], icon: 'groups', labelKey: 'routes.teamManage' },
  { name: 'ShopManage', matchNames: ['ShopManage'], icon: 'store', labelKey: 'routes.shopManage' },
  { name: 'TaskManage', matchNames: ['TaskManage'], icon: 'assignment', labelKey: 'routes.taskManage' },
  { name: 'WorkschdSettings', matchNames: ['WorkschdSettings'], icon: 'tune', labelKey: 'routes.workschdSettings', adminOnly: true },
]

const isAdminRole = computed(() => {
  if (userStore.rbacProfile?.isSuperAdmin) return true
  const roles = userStore.user?.accountRoles ?? []
  return roles.some((r: any) => r.roleType === 'ADMIN' || r.roleType === 'SUPER_ADMIN')
})

const showAdminNav = computed(() => {
  const path = route?.path ?? ''
  return path.startsWith('/workschd/admin')
})

const adminNavItems = computed(() =>
  ALL_ADMIN_NAV_ITEMS.filter((item) => !item.adminOnly || isAdminRole.value)
)

function isNavActive(item: AdminNavItem): boolean {
  const current = String(route?.name ?? '')
  return item.matchNames.includes(current)
}
</script>
