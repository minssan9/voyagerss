<template>
  <AdminPage :title="t('routes.adminRecords')" :subtitle="t('adminRecords.subtitle')" test-id="admin-records">
    <template #toolbar>
      <q-select
        v-model="current"
        :options="options"
        emit-value
        map-options
        outlined
        dense
        stack-label
        :label="t('adminRecords.dataSelectLabel')"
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

const { t, te } = useI18n()
const resources = ref<AdminResource[]>([])
const current = ref('')
const options = computed(() =>
  resources.value.map((resource) => ({
    label: te(`adminRecords.resources.${resource.key}`) ? t(`adminRecords.resources.${resource.key}`) : resource.key,
    value: resource.key,
  }))
)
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
