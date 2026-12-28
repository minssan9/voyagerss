<template>
  <div class="task-employee-grid">
    <div class="workschd-crud-bar">
      <q-input
        v-model="searchText"
        dense
        outlined
        clearable
        :placeholder="t('team.member.searchPlaceholder')"
        class="workschd-crud-bar__search"
      >
        <template #prepend>
          <q-icon name="search" />
        </template>
      </q-input>
      <q-select
        v-model="statusFilter"
        :options="statusOptions"
        :label="t('task.status')"
        dense
        outlined
        clearable
        emit-value
        map-options
        class="workschd-crud-bar__filter"
      />
      <q-btn
        color="primary"
        icon="refresh"
        flat
        round
        :aria-label="t('team.manage.refreshTeams')"
        :loading="loading"
        @click="loadGridData"
      />
    </div>

    <div v-if="!loading && filteredRows.length === 0" class="workschd-empty">
      <q-icon name="people_outline" size="32px" />
      <div>{{ t('funeral.admin.noApplicants') }}</div>
    </div>

    <!-- Mobile Cards -->
    <div v-else-if="$q.screen.lt.md" class="workschd-mobile-list">
      <div
        v-for="emp in filteredRows"
        :key="emp.id"
        class="workschd-mobile-card"
        @click="emit('employee-selected', emp.raw)"
      >
        <div class="workschd-mobile-card__header">
          <div>
            <h4 class="workschd-mobile-card__title">{{ emp.accountName }}</h4>
            <p class="workschd-mobile-card__subtitle">{{ emp.accountEmail || `#${emp.accountId}` }}</p>
          </div>
          <q-chip
            dense
            size="sm"
            :color="getRequestStatusColor(emp.status)"
            text-color="white"
          >
            {{ getRequestStatusLabel(emp.status) }}
          </q-chip>
        </div>

        <div class="workschd-mobile-card__meta">
          <span v-if="emp.appliedAt" class="workschd-mobile-card__meta-item">
            <q-icon name="schedule" size="15px" />
            {{ formatDateTime(emp.appliedAt) }}
          </span>
          <span v-if="emp.joinedAt" class="workschd-mobile-card__meta-item">
            <q-icon name="login" size="15px" />
            {{ formatDateTime(emp.joinedAt) }}
          </span>
          <span v-if="emp.leftAt" class="workschd-mobile-card__meta-item">
            <q-icon name="logout" size="15px" />
            {{ formatDateTime(emp.leftAt) }}
          </span>
        </div>

        <div v-if="emp.status === 'PENDING'" class="workschd-mobile-card__actions" @click.stop>
          <q-btn
            unelevated
            no-caps
            color="positive"
            icon="check"
            :label="t('task.dialog.approve')"
            @click="emitRequestAction('approve', emp)"
          />
          <q-btn
            outline
            no-caps
            color="negative"
            icon="close"
            :label="t('task.dialog.reject')"
            @click="emitRequestAction('reject', emp)"
          />
        </div>
      </div>
    </div>

    <!-- Desktop Table -->
    <q-card v-else flat bordered>
      <q-table
        :rows="filteredRows"
        :columns="columns"
        row-key="id"
        flat
        :loading="loading"
        :pagination="{ rowsPerPage: 10 }"
        @row-click="(_, row) => emit('employee-selected', row.raw)"
      >
        <template #body-cell-status="props">
          <q-td :props="props">
            <q-chip
              dense
              size="sm"
              :color="getRequestStatusColor(props.row.status)"
              text-color="white"
            >
              {{ getRequestStatusLabel(props.row.status) }}
            </q-chip>
          </q-td>
        </template>

        <template #body-cell-actions="props">
          <q-td :props="props">
            <div v-if="props.row.status === 'PENDING'" class="row justify-end q-gutter-xs">
              <q-btn
                dense
                unelevated
                no-caps
                size="sm"
                color="positive"
                :label="t('task.dialog.approve')"
                @click.stop="emitRequestAction('approve', props.row)"
              />
              <q-btn
                dense
                outline
                no-caps
                size="sm"
                color="negative"
                :label="t('task.dialog.reject')"
                @click.stop="emitRequestAction('reject', props.row)"
              />
            </div>
          </q-td>
        </template>
      </q-table>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, watch } from 'vue'
import { useQuasar, date } from 'quasar'
import { useI18n } from 'vue-i18n'
import apiTask, { TaskEmployee } from '@/modules/workschd/api/api-task'
import { JoinRequest } from '@/types/workschd/task'
import { getRequestStatusColor, getRequestStatusLabel } from '@/types/workschd/status'

interface NormalizedEmployee {
  id: number
  taskId: number
  accountId: number
  accountName: string
  accountEmail: string
  status: string
  appliedAt: string | null
  approvedAt: string | null
  joinedAt: string | null
  leftAt: string | null
  raw: TaskEmployee
}

const props = defineProps<{
  taskId: number
}>()

const emit = defineEmits<{
  (e: 'employee-selected', employee: TaskEmployee): void
  (e: 'approve', request: JoinRequest): void
  (e: 'reject', request: JoinRequest): void
}>()

const $q = useQuasar()
const { t } = useI18n()

const rows = ref<NormalizedEmployee[]>([])
const loading = ref(false)
const searchText = ref('')
const statusFilter = ref<string | null>(null)

const statusOptions = computed(() => [
  { label: getRequestStatusLabel('PENDING'), value: 'PENDING' },
  { label: getRequestStatusLabel('APPROVED'), value: 'APPROVED' },
  { label: getRequestStatusLabel('REJECTED'), value: 'REJECTED' },
  { label: getRequestStatusLabel('ACTIVE'), value: 'ACTIVE' },
  { label: getRequestStatusLabel('INACTIVE'), value: 'INACTIVE' },
])

const columns = computed(() => [
  { name: 'accountName', label: t('rbac.common.name'), field: 'accountName', align: 'left' as const, sortable: true },
  { name: 'accountEmail', label: t('team.member.email'), field: 'accountEmail', align: 'left' as const },
  { name: 'status', label: t('task.status'), field: 'status', align: 'center' as const, sortable: true },
  { name: 'appliedAt', label: t('task.date'), field: (row: NormalizedEmployee) => formatDateTime(row.appliedAt), align: 'left' as const },
  { name: 'joinedAt', label: t('taskList.checkIn'), field: (row: NormalizedEmployee) => formatDateTime(row.joinedAt), align: 'left' as const },
  { name: 'leftAt', label: t('taskList.checkOut'), field: (row: NormalizedEmployee) => formatDateTime(row.leftAt), align: 'left' as const },
  { name: 'actions', label: '', field: 'actions', align: 'right' as const },
])

const filteredRows = computed(() => {
  const q = searchText.value.trim().toLowerCase()
  return rows.value.filter((emp) => {
    if (statusFilter.value && emp.status !== statusFilter.value) return false
    if (!q) return true
    return emp.accountName.toLowerCase().includes(q)
      || emp.accountEmail.toLowerCase().includes(q)
      || String(emp.accountId).includes(q)
  })
})

function formatDateTime(value: string | null): string {
  if (!value) return '-'
  return date.formatDate(value, 'MM-DD HH:mm')
}

function emitRequestAction(action: 'approve' | 'reject', emp: NormalizedEmployee) {
  const payload: JoinRequest = {
    id: emp.id,
    taskId: emp.taskId,
    accountId: emp.accountId,
    workerName: emp.accountName,
    requestDate: emp.appliedAt || '',
    status: emp.status,
  }
  if (action === 'approve') emit('approve', payload)
  else emit('reject', payload)
}

async function loadGridData() {
  if (!props.taskId) return
  loading.value = true
  try {
    const response = await apiTask.getTaskEmployees(props.taskId)
    const payload = response.data as any
    const list = Array.isArray(payload) ? payload : (payload?.content ?? payload?.data ?? [])
    rows.value = list.map((item: any) => ({
      id: item.id,
      taskId: item.taskId ?? props.taskId,
      accountId: item.accountId,
      accountName: item.account?.username || item.accountName || `#${item.accountId}`,
      accountEmail: item.account?.email || item.accountEmail || '',
      status: item.status || 'PENDING',
      appliedAt: item.appliedAt || item.requestDate || null,
      approvedAt: item.approvedAt || null,
      joinedAt: item.joinedAt || null,
      leftAt: item.leftAt || null,
      raw: item,
    }))
  } catch (error) {
    console.error('Error loading task employees:', error)
    $q.notify({ type: 'negative', message: t('task.manage.notify.fetchFailed') })
    rows.value = []
  } finally {
    loading.value = false
  }
}

watch(() => props.taskId, (newTaskId) => {
  if (newTaskId) {
    searchText.value = ''
    statusFilter.value = null
    void loadGridData()
  }
})

onMounted(() => {
  if (props.taskId) {
    void loadGridData()
  }
})

defineExpose({ reload: loadGridData })
</script>

<script lang="ts">
export default {
  name: 'TaskEmployeeGrid'
}
</script>
