<template>
  <AdminPage :title="t('routes.adminUsers')" subtitle="사용자 계정을 만들고 정보와 상태를 바꿉니다." test-id="admin-users">
    <AdminCrudTable :api="adminUsers" :fields="fields" :columns="columns" delete-label="email" :can-delete="(row) => row.id !== myId">
      <template #row-actions="{ row }">
        <q-btn
          flat dense round icon="manage_accounts" aria-label="모듈 권한"
          :to="{ name: 'platform-subscriptions', query: { userId: row.id } }"
        >
          <q-tooltip>모듈 권한</q-tooltip>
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

const columns = [
  { name: 'email', label: '이메일' },
  { name: 'displayName', label: '이름' },
  { name: 'status', label: '상태' },
  { name: 'modules', label: '구독 모듈' },
  { name: 'roles', label: '역할' },
]

function fields(row?: AdminUser): AdminField[] {
  return [
    { name: 'email', label: '이메일', required: !row || Boolean(row.email) },
    { name: 'displayName', label: '이름', required: !row || Boolean(row.displayName) },
    { name: 'status', label: '상태', options: ['ACTIVE', 'INACTIVE'], updateOnly: true, required: true },
    { name: 'password', label: '비밀번호', type: 'password', required: !row, hint: row ? '바꿀 때만 입력하세요 (8자 이상)' : '8자 이상' },
  ]
}
</script>
