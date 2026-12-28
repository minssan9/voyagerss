<template>
  <AdminPage :title="t('rbac.title')" :subtitle="t('rbac.subtitle')">
    <template #toolbar>
      <q-tabs
        :model-value="activeTab"
        dense
        no-caps
        align="left"
        outside-arrows
        mobile-arrows
        indicator-color="primary"
        class="text-primary"
      >
        <q-route-tab name="roles" :label="t('rbac.tabs.roles')" to="/admin/rbac/roles" />
        <q-route-tab name="permissions" :label="t('rbac.tabs.permissions')" to="/admin/rbac/permissions" />
        <q-route-tab name="role-permissions" :label="t('rbac.tabs.rolePermissions')" to="/admin/rbac/role-permissions" />
        <q-route-tab name="subjects" :label="t('rbac.tabs.subjects')" to="/admin/rbac/subjects" />
      </q-tabs>
    </template>
    <router-view />
  </AdminPage>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AdminPage from '@/views/admin/AdminPage.vue'

const route = useRoute()
const { t } = useI18n()

const activeTab = computed(() => {
  const p = route.path
  if (p.includes('role-permissions')) return 'role-permissions'
  if (p.includes('permissions')) return 'permissions'
  if (p.includes('subjects')) return 'subjects'
  return 'roles'
})
</script>
