<template>
  <AdminPage :title="t('routes.adminRecords')" subtitle="모듈별 주요 데이터를 조회하고 관리합니다." test-id="admin-records">
    <template #toolbar>
      <q-select
        v-model="current"
        :options="options"
        emit-value
        map-options
        outlined
        dense
        stack-label
        label="데이터"
        class="admin-records__select"
        data-testid="admin-records-select"
      />
    </template>
    <q-banner v-if="selected?.note" dense rounded class="bg-blue-1 text-blue-10 q-mb-md" data-testid="admin-records-note">
      {{ selected.note }}
    </q-banner>
    <AdminCrudTable
      v-if="selected"
      :key="selected.key"
      :api="api"
      :fields="selected.fields"
      :columns="columns"
      :read-only="selected.readOnly"
    />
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
  tasks: '근무 작업',
  teamMembers: '팀 구성원',
  funeralEvents: '장례 일정',
  floors: '공항 층',
  waypoints: '공항 경유지',
  chartPlates: '항공 차트',
  runs: 'Auto-PR 실행',
  gitProviders: 'Auto-PR Git 제공자',
  repositories: 'Auto-PR 저장소',
  consultingPayments: '컨설팅 결제 (읽기 전용)',
  consultingContent: '컨설팅 사이트 문구',
  airspaceEvents: '공역 이벤트',
}

const { t } = useI18n()
const resources = ref<AdminResource[]>([])
const current = ref('')
const options = computed(() => resources.value.map((resource) => ({ label: LABELS[resource.key] ?? resource.key, value: resource.key })))
const selected = computed(() => resources.value.find((resource) => resource.key === current.value))
const api = computed(() => adminCrud(`/admin/records/${current.value}`))
const columns = computed(() => {
  const fields = (selected.value?.fields ?? []).filter((field) => field.name !== 'id' && field.type !== 'password')
  const short = fields.filter((field) => field.type !== 'text')
  return [{ name: 'id' }, ...(short.length > 1 ? short : fields).slice(0, 6)]
})

onMounted(async () => {
  resources.value = await fetchAdminResources()
  current.value = resources.value[0]?.key ?? ''
})
</script>
