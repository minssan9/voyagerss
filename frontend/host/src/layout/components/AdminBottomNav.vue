<template>
  <nav class="admin-tabbar" :aria-label="t('admin.quickNav')">
    <router-link
      v-for="item in navItems"
      :key="item.name"
      :to="{ name: item.name }"
      class="admin-tabbar__item"
      :class="{ 'admin-tabbar__item--active': isActive(item) }"
      :aria-current="isActive(item) ? 'page' : undefined"
    >
      <q-icon :name="item.icon" size="21px" aria-hidden="true" />
      <span>{{ t(item.shortLabelKey) }}</span>
    </router-link>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useUserStore } from '@/stores/common/store_user'

const route = useRoute()
const { t } = useI18n()
const userStore = useUserStore()

interface AdminBottomNavItem {
  name: string
  matchNames: string[]
  icon: string
  shortLabelKey: string
  adminOnly?: boolean
}

const ALL_ITEMS: AdminBottomNavItem[] = [
  { name: 'AdminDashboard', matchNames: ['AdminDashboard'], icon: 'dashboard', shortLabelKey: 'admin.navShort.dashboard', adminOnly: true },
  { name: 'TeamManage', matchNames: ['TeamManage'], icon: 'groups', shortLabelKey: 'admin.navShort.team' },
  { name: 'ShopManage', matchNames: ['ShopManage'], icon: 'store', shortLabelKey: 'admin.navShort.shops' },
  { name: 'TaskManage', matchNames: ['TaskManage', 'TaskManageMobile'], icon: 'assignment', shortLabelKey: 'admin.navShort.tasks' },
  { name: 'WorkschdSettings', matchNames: ['WorkschdSettings'], icon: 'tune', shortLabelKey: 'admin.navShort.settings', adminOnly: true },
]

const isAdminRole = computed(() => {
  if (userStore.rbacProfile?.isSuperAdmin) return true
  const roles = userStore.user?.accountRoles ?? []
  return roles.some((r: any) => r.roleType === 'ADMIN' || r.roleType === 'SUPER_ADMIN')
})

const navItems = computed(() => ALL_ITEMS.filter((item) => !item.adminOnly || isAdminRole.value))

function isActive(item: AdminBottomNavItem): boolean {
  return item.matchNames.includes(String(route?.name ?? ''))
}
</script>
