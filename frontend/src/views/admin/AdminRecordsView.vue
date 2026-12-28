<template>
  <AdminPage :title="t('routes.adminRecords')" subtitle="모듈별 주요 데이터를 조회하고 관리합니다." test-id="admin-records">
    <template #toolbar>
      <q-tabs v-model="current" dense no-caps align="left" class="text-primary">
        <q-tab v-for="resource in resources" :key="resource.key" :name="resource.key" :label="LABELS[resource.key] ?? resource.key" />
      </q-tabs>
    </template>
    <AdminCrudTable v-if="selected" :key="selected.key" :api="api" :fields="selected.fields" :columns="columns" />
  </AdminPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminPage from '@/views/admin/AdminPage.vue'
import AdminCrudTable from '@/components/admin/AdminCrudTable.vue'
import { adminCrud, fetchAdminResources, type AdminResource } from '@/api/system/api-admin'

const LABELS: Record<string, string> = {
  teams: '근무 팀',
  shops: '근무지',
  funeralHomes: '장례식장',
  terminals: '공항 터미널',
  flightGates: '항공편 게이트',
  issues: 'Auto-PR 이슈',
  allowedOrigins: 'Auto-PR 허용 출처',
  productPrices: '상품 가격',
  feedback: '피드백',
}

const { t } = useI18n()
const resources = ref<AdminResource[]>([])
const current = ref('')
const selected = computed(() => resources.value.find((resource) => resource.key === current.value))
const api = computed(() => adminCrud(`/admin/records/${current.value}`))
const columns = computed(() => [
  { name: 'id' },
  ...(selected.value?.fields ?? []).filter((field) => field.name !== 'id' && field.type !== 'text').slice(0, 6),
])

onMounted(async () => {
  resources.value = await fetchAdminResources()
  current.value = resources.value[0]?.key ?? ''
})
</script>
