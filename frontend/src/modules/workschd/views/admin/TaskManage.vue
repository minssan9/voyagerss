<template>
  <WorkschdPage :title="t('task.manage.pageTitle')" :subtitle="t('task.manage.pageSubtitle')" test-id="task-manage-page">
    <template #actions>
      <q-btn
        flat
        round
        dense
        color="grey-7"
        icon="refresh"
        :aria-label="t('team.manage.refreshTeams')"
        :loading="isLoading"
        @click="loadGridData"
      />
      <q-btn
        class="workschd-btn"
        unelevated
        no-caps
        dense
        icon="add"
        :label="t('task.manage.registerTask')"
        @click="openAddTaskDialog"
      />
    </template>

    <!-- Search & Status Filter Bar -->
    <div class="workschd-crud-bar">
      <q-input
        v-model="searchQuery"
        :placeholder="t('task.manage.searchPlaceholder')"
        outlined
        dense
        clearable
        class="workschd-crud-bar__search"
      >
        <template #prepend>
          <q-icon name="search" />
        </template>
      </q-input>

      <div class="workschd-crud-bar__chips" role="group" :aria-label="t('task.status')">
        <button
          v-for="opt in statusFilterChips"
          :key="opt.value || 'ALL'"
          type="button"
          class="workschd-crud-chip"
          :class="{ 'workschd-crud-chip--active': statusFilter === opt.value }"
          @click="selectStatusFilter(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- Empty State -->
    <div v-if="!isLoading && filteredTasks.length === 0" class="workschd-empty q-mb-md">
      <q-icon name="event_busy" size="40px" />
      <div>{{ t('task.manage.empty') }}</div>
    </div>

    <!-- Mobile Card List -->
    <div v-else-if="$q.screen.lt.md" class="workschd-mobile-list q-mb-md">
      <div
        v-for="task in filteredTasks"
        :key="task.id"
        class="workschd-mobile-card workschd-mobile-card--interactive task-card"
        @click="openTaskDialog(task, 'view')"
      >
        <div class="workschd-mobile-card__header">
          <div>
            <h3 class="workschd-mobile-card__title">{{ task.title }}</h3>
            <p v-if="task.description" class="workschd-mobile-card__subtitle">{{ task.description }}</p>
          </div>
          <q-chip
            :color="getTaskStatusColor(task.status)"
            text-color="white"
            dense
            size="sm"
          >
            {{ getTaskStatusLabel(task.status) }}
          </q-chip>
        </div>

        <div class="workschd-mobile-card__meta">
          <span class="workschd-mobile-card__meta-item">
            <q-icon name="store" size="16px" />
            {{ resolveShopName(task) }}
          </span>
          <span v-if="resolveTeamName(task)" class="workschd-mobile-card__meta-item">
            <q-icon name="groups" size="16px" />
            {{ resolveTeamName(task) }}
          </span>
          <span class="workschd-mobile-card__meta-item">
            <q-icon name="group" size="16px" />
            {{ t('task.manage.staffCount', { current: task.currentWorkerCount ?? 0, total: task.workerCount ?? 0 }) }}
          </span>
          <span class="workschd-mobile-card__meta-item">
            <q-icon name="event" size="16px" />
            {{ formatDateRange(task.startDateTime, task.endDateTime) }}
          </span>
        </div>

        <div class="workschd-mobile-card__actions" @click.stop>
          <q-btn
            flat
            no-caps
            class="workschd-btn-tonal"
            icon="people"
            :label="t('task.manage.manageWorkers')"
            @click="openTaskDialog(task, 'view')"
          />
          <div class="workschd-mobile-card__actions-end">
            <q-btn
              flat
              no-caps
              color="secondary"
              icon="edit"
              :label="t('common.edit')"
              @click="openTaskDialog(task, 'edit')"
            />
            <q-btn
              flat
              round
              color="negative"
              icon="delete"
              :aria-label="t('common.delete')"
              @click="confirmDeleteTask(task)"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Desktop Table -->
    <q-card v-else flat bordered class="q-mb-md">
      <q-table
        :rows="filteredTasks"
        :columns="tableColumns"
        row-key="id"
        flat
        :loading="isLoading"
        hide-pagination
        :rows-per-page-options="[0]"
        @row-click="(_, row) => openTaskDialog(row, 'view')"
      >
        <template #body-cell-title="props">
          <q-td :props="props">
            <div class="clickable-cell text-weight-medium task-row-trigger">{{ props.row.title }}</div>
            <div v-if="props.row.description" class="text-caption text-grey-7 ellipsis" style="max-width: 240px;">
              {{ props.row.description }}
            </div>
          </q-td>
        </template>

        <template #body-cell-status="props">
          <q-td :props="props">
            <q-chip :color="getTaskStatusColor(props.row.status)" text-color="white" dense size="sm">
              {{ getTaskStatusLabel(props.row.status) }}
            </q-chip>
          </q-td>
        </template>

        <template #body-cell-actions="props">
          <q-td :props="props">
            <q-btn
              flat
              dense
              round
              icon="visibility"
              color="primary"
              :aria-label="t('task.manage.manageWorkers')"
              @click.stop="openTaskDialog(props.row, 'view')"
            />
            <q-btn
              flat
              dense
              round
              icon="edit"
              color="secondary"
              :aria-label="t('common.edit')"
              @click.stop="openTaskDialog(props.row, 'edit')"
            />
            <q-btn
              flat
              dense
              round
              icon="delete"
              color="negative"
              :aria-label="t('common.delete')"
              @click.stop="confirmDeleteTask(props.row)"
            />
          </q-td>
        </template>
      </q-table>
    </q-card>

    <Pagination
      v-if="totalCount > 0"
      :total-items="totalCount"
      :initial-page="pageRequest.page + 1"
      :initial-page-size="pageRequest.size"
      :emit-on-mount="false"
      @page-change="onPageChange"
    />

    <!-- Unified Task Dialog -->
    <TaskDialog
      v-model="showTaskDialog"
      :task="selectedTask"
      :initial-mode="dialogInitialMode"
      :teams="teams"
      :shops="activeShops"
      :requests="selectedTaskRequests"
      :teamMembers="teamMembers"
      :isSubmitting="isSubmitting"
      @submit="handleTaskUpdate"
      @add="handleTaskSubmit"
      @delete="handleTaskDelete"
      @team-change="handleDialogTeamChange"
      @join-request="confirmJoinRequest"
      @cancel="confirmCancel"
      @approve="handleApproveRequest"
      @reject="handleRejectRequest"
      @complete="handleCompleteTask"
      @assign="handleAssignEmployee"
    />
  </WorkschdPage>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { useQuasar, date } from 'quasar'
import { useI18n } from 'vue-i18n'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import TaskDialog from '@/modules/workschd/components/dialog/TaskDialog.vue'
import Pagination from '@/components/common/Pagination.vue'
import { useUserStore } from '@/stores/common/store_user'
import { useTeamStore } from '@/modules/workschd/store/store_team'
import apiTask from '@/modules/workschd/api/api-task'
import apiTeam, { TeamDTO } from '@/modules/workschd/api/api-team'
import apiTeamShop, { Shop } from '@/modules/workschd/api/api-team-shop'
import { PageDTO } from '@/api/common/api-common'
import { Task, TaskEmployee, JoinRequest } from '@/types/workschd/task'
import { TaskStatus, RequestStatus, getTaskStatusLabel, getTaskStatusColor } from '@/types/workschd/status'

const $q = useQuasar()
const { t } = useI18n()
const userStore = useUserStore()
const teamStore = useTeamStore()

const tasks = ref<Task[]>([])
const totalCount = ref(0)
const isLoading = ref(false)
const searchQuery = ref('')
const statusFilter = ref<string>('')
const pageRequest = ref<PageDTO>({ page: 0, size: 20 })

const shops = computed(() => teamStore.shops)
const teams = ref<TeamDTO[]>([])
const dialogShops = ref<Shop[] | null>(null)
const activeShops = computed(() => dialogShops.value ?? shops.value)
const showTaskDialog = ref(false)
const dialogInitialMode = ref<'view' | 'edit' | 'add'>('view')
const selectedTaskRequests = ref<JoinRequest[]>([])
const selectedTask = ref<Task | null>(null)
const teamMembers = ref<Array<{ accountId: number; username?: string }>>([])
const isSubmitting = ref(false)

const statusFilterChips = computed(() => [
  { label: t('task.manage.allStatuses'), value: '' },
  { label: getTaskStatusLabel(TaskStatus.OPEN), value: TaskStatus.OPEN },
  { label: getTaskStatusLabel(TaskStatus.SCHEDULED), value: TaskStatus.SCHEDULED },
  { label: getTaskStatusLabel(TaskStatus.IN_PROGRESS), value: TaskStatus.IN_PROGRESS },
  { label: getTaskStatusLabel(TaskStatus.CLOSED), value: TaskStatus.CLOSED },
  { label: getTaskStatusLabel(TaskStatus.COMPLETED), value: TaskStatus.COMPLETED },
  { label: getTaskStatusLabel(TaskStatus.CANCELLED), value: TaskStatus.CANCELLED },
])

function resolveShopName(task: any): string {
  return task?.shop?.name || task?.shopName || t('task.mobileManage.noShop')
}

function resolveTeamName(task: any): string {
  return task?.team?.name || task?.teamName || ''
}

function formatDateRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  const sDate = date.formatDate(start, 'MM.DD')
  const eDate = date.formatDate(end, 'MM.DD')
  const sTime = date.formatDate(start, 'HH:mm')
  const eTime = date.formatDate(end, 'HH:mm')
  return sDate === eDate ? `${sDate} ${sTime}-${eTime}` : `${sDate} ${sTime} ~ ${eDate} ${eTime}`
}

const filteredTasks = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return tasks.value.filter((task) => {
    if (statusFilter.value && task.status !== statusFilter.value) return false
    if (!q) return true
    return (task.title || '').toLowerCase().includes(q)
      || (task.description || '').toLowerCase().includes(q)
      || resolveShopName(task).toLowerCase().includes(q)
      || resolveTeamName(task).toLowerCase().includes(q)
  })
})

const tableColumns = computed(() => [
  { name: 'title', label: t('task.manage.grid.title'), field: 'title', align: 'left' as const, sortable: true },
  { name: 'shop', label: t('task.manage.grid.shop'), field: (row: any) => resolveShopName(row), align: 'left' as const },
  { name: 'team', label: t('task.manage.grid.team'), field: (row: any) => resolveTeamName(row) || '-', align: 'left' as const },
  {
    name: 'workers',
    label: t('task.manage.grid.workerCount'),
    field: (row: Task) => `${row.currentWorkerCount ?? 0} / ${row.workerCount ?? 0}`,
    align: 'center' as const,
  },
  {
    name: 'schedule',
    label: t('task.date'),
    field: (row: Task) => formatDateRange(row.startDateTime, row.endDateTime),
    align: 'left' as const,
  },
  { name: 'status', label: t('task.manage.grid.status'), field: 'status', align: 'center' as const, sortable: true },
  { name: 'actions', label: t('team.manage.grid.actions'), field: 'actions', align: 'right' as const },
])

function selectStatusFilter(status: string) {
  statusFilter.value = status
  pageRequest.value.page = 0
  void loadGridData()
}

function onPageChange(next: PageDTO) {
  pageRequest.value = { ...pageRequest.value, ...next }
  void loadGridData()
}

async function openTaskDialog(task: Task, mode: 'view' | 'edit' = 'view') {
  selectedTask.value = task
  dialogInitialMode.value = mode
  showTaskDialog.value = true
  await Promise.all([
    loadPendingRequests(task.id),
    loadTeamMembers(task.teamId),
    task.teamId ? loadShopsForTeam(task.teamId) : Promise.resolve(),
  ])
}

async function openAddTaskDialog() {
  const defaultTeamId = userStore.user?.teamId || teams.value[0]?.id || 0
  if (defaultTeamId) {
    await loadShopsForTeam(defaultTeamId)
  }
  const now = new Date()
  selectedTask.value = {
    title: '',
    description: '',
    workerCount: 1,
    startDateTime: date.formatDate(now, 'YYYY-MM-DD') + 'T09:00',
    endDateTime: date.formatDate(now, 'YYYY-MM-DD') + 'T18:00',
    status: TaskStatus.OPEN,
    teamId: defaultTeamId,
    shopId: activeShops.value[0]?.id ?? null,
    active: true,
    taskEmployees: []
  }
  dialogInitialMode.value = 'add'
  showTaskDialog.value = true
}

async function loadShopsForTeam(teamId: number) {
  try {
    const res = await apiTeamShop.getShopsByTeamId(teamId)
    dialogShops.value = Array.isArray(res.data) ? res.data : []
  } catch {
    dialogShops.value = null
  }
}

async function handleDialogTeamChange(teamId: number) {
  await Promise.all([loadShopsForTeam(teamId), loadTeamMembers(teamId)])
}

async function loadTeams() {
  if (typeof apiTeam.getTeams !== 'function') return
  try {
    const response = await apiTeam.getTeams({ page: 0, size: 100 })
    const payload = response.data as any
    teams.value = Array.isArray(payload) ? payload : (payload?.content ?? [])
  } catch {
    teams.value = []
  }
}

async function loadTeamMembers(teamId?: number | null) {
  teamMembers.value = []
  const id = teamId || userStore.user?.teamId
  if (!id) return
  try {
    const response = await apiTeam.getTeamMembers(id, { page: 0, size: 100 })
    const payload = response.data as any
    const rows = Array.isArray(payload) ? payload : (payload?.content ?? [])
    teamMembers.value = rows
      .map((row: any) => ({
        accountId: row.accountId,
        username: row.username || row.account?.username,
      }))
      .filter((row: { accountId?: number }) => row.accountId)
  } catch {
    teamMembers.value = []
  }
}

async function loadPendingRequests(taskId?: number) {
  selectedTaskRequests.value = []
  if (!taskId) return
  try {
    const response = await apiTask.getTaskEmployees(taskId)
    const payload = response.data as any
    const employees = Array.isArray(payload) ? payload : (payload?.content ?? [])
    selectedTaskRequests.value = employees
      .filter((employee: any) => employee.status === RequestStatus.PENDING)
      .map((employee: any) => ({
        id: employee.id,
        taskId: employee.taskId,
        accountId: employee.accountId,
        workerName: employee.account?.username || employee.accountName || String(employee.accountId),
        requestDate: employee.appliedAt || employee.requestDate || '',
        status: employee.status,
      }))
  } catch {
    selectedTaskRequests.value = []
  }
}

async function loadGridData() {
  isLoading.value = true
  try {
    const response = await apiTask.fetchTasks({
      page: pageRequest.value.page,
      size: pageRequest.value.size,
      status: statusFilter.value || undefined,
    })
    const payload = response.data as any
    tasks.value = Array.isArray(payload) ? payload : (payload?.content ?? [])
    totalCount.value = Array.isArray(payload) ? payload.length : (payload?.totalElements ?? tasks.value.length)
    if (selectedTask.value?.id) {
      const updated = tasks.value.find((item) => item.id === selectedTask.value?.id)
      if (updated) selectedTask.value = updated
    }
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.fetchFailed') })
  } finally {
    isLoading.value = false
  }
}

async function handleTaskSubmit(newTaskData: Task) {
  try {
    isSubmitting.value = true
    await apiTask.createTask(newTaskData)
    await loadGridData()
    showTaskDialog.value = false
    $q.notify({ type: 'positive', message: t('task.manage.notify.registerSuccess') })
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.registerFailed') })
  } finally {
    isSubmitting.value = false
  }
}

async function handleTaskUpdate(updatedTask: Task) {
  try {
    isSubmitting.value = true
    await apiTask.updateTask(updatedTask)
    await loadGridData()
    showTaskDialog.value = false
    if (selectedTask.value && selectedTask.value.id === updatedTask.id) {
      selectedTask.value = updatedTask
    }
    $q.notify({ type: 'positive', message: t('task.manage.notify.updateSuccess') })
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.updateFailed') })
  } finally {
    isSubmitting.value = false
  }
}

function confirmDeleteTask(task: Task) {
  if (!task.id) return
  $q.dialog({
    title: t('task.deleteConfirmTitle'),
    message: t('task.deleteConfirmMessage', { title: task.title }),
    cancel: true,
    persistent: true,
    ok: { color: 'negative', label: t('common.delete') }
  }).onOk(() => {
    void handleTaskDelete(task)
  })
}

async function handleTaskDelete(task: Task) {
  if (!task.id) return
  try {
    isSubmitting.value = true
    await apiTask.deleteTask(task.id)
    showTaskDialog.value = false
    await loadGridData()
    $q.notify({ type: 'positive', message: t('task.manage.notify.deleteSuccess') })
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.deleteFailed') })
  } finally {
    isSubmitting.value = false
  }
}

async function handleApproveRequest(request: JoinRequest) {
  try {
    await apiTask.approveJoinRequest({
      id: request.id,
      taskId: request.taskId,
      accountId: request.accountId,
      status: request.status,
      content: '',
      description: '',
      size: 0
    })
    $q.notify({ type: 'positive', message: t('task.manage.notify.approveSuccess') })
    selectedTaskRequests.value = selectedTaskRequests.value.filter((r) => r.id !== request.id)
    await loadGridData()
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.approveFailed') })
  }
}

async function handleRejectRequest(request: JoinRequest) {
  try {
    await apiTask.rejectJoinRequest({
      id: request.id,
      taskId: request.taskId,
      accountId: request.accountId,
      status: request.status,
      size: 0
    })
    $q.notify({ type: 'positive', message: t('task.manage.notify.rejectSuccess') })
    selectedTaskRequests.value = selectedTaskRequests.value.filter((r) => r.id !== request.id)
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.rejectFailed') })
  }
}

async function handleAssignEmployee(accountId: number) {
  if (!selectedTask.value?.id) return
  try {
    await apiTask.assignEmployee(selectedTask.value.id, accountId)
    await loadGridData()
    $q.notify({ type: 'positive', message: t('task.manage.notify.assignSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.assignFailed') })
  }
}

async function handleCompleteTask(task: Task) {
  if (!task?.id) return
  try {
    await apiTask.completeTask(task.id)
    await loadGridData()
    showTaskDialog.value = false
    $q.notify({ type: 'positive', message: t('task.manage.notify.completeSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.completeFailed') })
  }
}

async function confirmJoinRequest(task: Task) {
  if (!task || !userStore.user?.accountId) return
  try {
    const requestData: Partial<TaskEmployee> = {
      taskId: task.id!,
      accountId: Number(userStore.user.accountId),
      status: RequestStatus.PENDING
    }
    await apiTask.createTaskEmployeeRequest(requestData)
    $q.notify({ type: 'positive', message: t('task.manage.notify.joinSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.joinFailed') })
  }
}

async function confirmCancel(task: Task) {
  if (!task || !task.id) return
  try {
    const updatedTask = { ...task, status: TaskStatus.CANCELLED }
    await apiTask.updateTask(updatedTask)
    await loadGridData()
    if (selectedTask.value && selectedTask.value.id === task.id) {
      selectedTask.value = updatedTask
    }
    $q.notify({ type: 'positive', message: t('task.manage.notify.cancelSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.cancelFailed') })
  }
}

async function loadTeamShops() {
  try {
    await teamStore.loadShops()
    if (teamStore.error) {
      $q.notify({ type: 'negative', message: teamStore.error })
    }
  } catch (error) {
    console.error('Error loading shops:', error)
  }
}

watch(() => userStore.user?.teamId, (newTeamId) => {
  if (newTeamId) {
    dialogShops.value = null
    void loadTeamShops()
  }
})

onMounted(async () => {
  await Promise.all([loadGridData(), loadTeamShops(), loadTeams()])
  if (!userStore.user?.teamId && teams.value[0]?.id) {
    await loadShopsForTeam(teams.value[0].id)
  }
})
</script>
