<template>
  <AdminPage :title="t('routes.adminUsers')" :subtitle="t('adminUsers.subtitle')" test-id="admin-users">
    <AdminCrudTable :api="adminUsers" :fields="fields" :columns="columns" delete-label="email" :can-delete="(row) => row.id !== myId">
      <template #row-actions="{ row }">
        <q-btn
          flat dense round icon="manage_accounts" :aria-label="t('adminUsers.modulePermissions')"
          :to="{ name: 'platform-subscriptions', query: { userId: row.id } }"
        >
          <q-tooltip>{{ t('adminUsers.modulePermissions') }}</q-tooltip>
        </q-btn>
      </template>
    </AdminCrudTable>
  </AdminPage>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminPage from '@/views/admin/AdminPage.vue'
import AdminCrudTable from '@/components/admin/AdminCrudTable.vue'
import { adminUsers, type AdminField, type AdminUser } from '@/api/system/api-admin'
import { useUserStore } from '@/stores/common/store_user'

const { t } = useI18n()
const userStore = useUserStore()
const myId = computed(() => userStore.rbacProfile?.userId)

const columns = computed(() => [
  { name: 'email', label: t('adminUsers.columns.email') },
  { name: 'displayName', label: t('adminUsers.columns.displayName') },
  { name: 'status', label: t('adminUsers.columns.status') },
  { name: 'modules', label: t('adminUsers.columns.modules') },
  { name: 'roles', label: t('adminUsers.columns.roles') },
])

function fields(row?: AdminUser): AdminField[] {
  return [
    { name: 'email', label: t('adminUsers.columns.email'), required: !row || Boolean(row.email) },
    { name: 'displayName', label: t('adminUsers.columns.displayName'), required: !row || Boolean(row.displayName) },
    { name: 'status', label: t('adminUsers.columns.status'), options: ['ACTIVE', 'INACTIVE'], updateOnly: true, required: true },
    {
      name: 'password',
      label: t('adminUsers.columns.password'),
      type: 'password',
      required: !row,
      hint: row ? t('adminUsers.passwordHintEdit') : t('adminUsers.passwordHintCreate'),
    },
  ]
}
</script>
