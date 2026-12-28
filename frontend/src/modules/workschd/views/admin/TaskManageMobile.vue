<template>
  <WorkschdPage :title="t('task.mobileManage.pageTitle')" :subtitle="t('task.mobileManage.pageSubtitle')" test-id="task-manage-mobile-page">
    <template #actions>
      <q-btn
        flat
        round
        dense
        color="grey-7"
        icon="refresh"
        :aria-label="t('team.manage.refreshTeams')"
        :loading="isLoading"
        @click="loadTasks"
      />
      <q-btn
        class="workschd-btn"
        unelevated
        no-caps
        dense
        icon="add"
        :label="t('task.mobileManage.addTask')"
        @click="openAddTaskDialog"
      />
    </template>

    <!-- Search & Status Filter -->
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

    <!-- Mobile Task Cards -->
    <q-list class="workschd-mobile-list">
      <div v-if="!isLoading && filteredTasks.length === 0" class="workschd-empty">
        <q-icon name="event_busy" size="40px" />
        <div>{{ t('task.mobileManage.empty') }}</div>
      </div>

      <q-item
        v-for="task in filteredTasks"
        :key="task.id"
        clickable
        class="workschd-mobile-card workschd-mobile-card--interactive column items-stretch"
        @click="openManageDialog(task, 'view')"
      >
        <div class="workschd-mobile-card__header">
          <div>
            <q-item-label class="workschd-mobile-card__title">{{ task.title }}</q-item-label>
            <q-item-label v-if="task.description" caption lines="2" class="workschd-mobile-card__subtitle">
              {{ task.description }}
            </q-item-label>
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
            @click="openManageDialog(task, 'view')"
          />
          <div class="workschd-mobile-card__actions-end">
            <q-btn
              flat
              no-caps
              color="secondary"
              icon="edit"
              :label="t('common.edit')"
              @click="openManageDialog(task, 'edit')"
            />
            <q-btn
              flat
              round
              color="negative"
              icon="delete"
              :aria-label="t('common.delete')"
              @click="confirmDelete(task)"
            />
          </div>
        </div>
      </q-item>
    </q-list>

    <Pagination
      v-if="totalCount > 0"
      :total-items="totalCount"
      :initial-page="pageRequest.page + 1"
      :initial-page-size="pageRequest.size"
      :emit-on-mount="false"
      @page-change="onPageChange"
    />

    <!-- Unified Mobile-Friendly Task Dialog (Create, View, Edit, Delete, Approve, Assign, Complete) -->
    <TaskDialog
      v-model="showManageDialog"
      :task="selectedTask"
      :initial-mode="dialogInitialMode"
      :teams="teams"
      :shops="activeShops"
      :requests="selectedTaskRequests"
      :teamMembers="teamMembers"
      :isSubmitting="isSubmitting"
      @add="handleCreateTask"
      @submit="handleManagedTaskUpdate"
      @delete="handleDeleteTask"
      @team-change="handleDialogTeamChange"
      @approve="handleApproveRequest"
      @reject="handleRejectRequest"
      @complete="handleCompleteTask"
      @assign="handleAssignEmployee"
      @cancel="handleCancelTask"
    />
  </WorkschdPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useQuasar, date } from 'quasar'
import { useI18n } from 'vue-i18n'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import Pagination from '@/components/common/Pagination.vue'
import TaskDialog from '@/modules/workschd/components/dialog/TaskDialog.vue'
import { useUserStore } from '@/stores/common/store_user'
import { useTeamStore } from '@/modules/workschd/store/store_team'
import taskApi from '@/modules/workschd/api/api-task'
import apiTeam, { TeamDTO } from '@/modules/workschd/api/api-team'
import apiTeamShop, { Shop } from '@/modules/workschd/api/api-team-shop'
import { PageDTO } from '@/api/common/api-common'
import { Task, JoinRequest, TaskEmployee } from '@/types/workschd/task'
import { TaskStatus, RequestStatus, getTaskStatusLabel, getTaskStatusColor } from '@/types/workschd/status'

const { t } = useI18n()
const $q = useQuasar()
const userStore = useUserStore()
const teamStore = useTeamStore()

const tasks = ref<Task[]>([])
const totalCount = ref(0)
const isLoading = ref(false)
const searchQuery = ref('')
const statusFilter = ref('')
const pageRequest = ref<PageDTO>({ page: 0, size: 20 })

const showManageDialog = ref(false)
const dialogInitialMode = ref<'view' | 'edit' | 'add'>('view')
const selectedTask = ref<Task | null>(null)
const selectedTaskRequests = ref<JoinRequest[]>([])
const teamMembers = ref<Array<{ accountId: number; username?: string }>>([])
const teams = ref<TeamDTO[]>([])
const dialogShops = ref<Shop[] | null>(null)
const activeShops = computed(() => dialogShops.value ?? teamStore.shops)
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

const filteredTasks = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return tasks.value.filter((task) => {
    if (statusFilter.value && task.status !== statusFilter.value) return false
    if (!q) return true
    return (task.title || '').toLowerCase().includes(q)
      || (task.description || '').toLowerCase().includes(q)
      || resolveShopName(task).toLowerCase().includes(q)
  })
})

watch(() => userStore.user?.teamId, (newTeamId) => {
  if (newTeamId) {
    dialogShops.value = null
    if (typeof teamStore.loadShops === 'function') {
      void teamStore.loadShops()
    }
  }
})

onMounted(async () => {
  await loadTasks()
  if (typeof teamStore.loadShops === 'function') {
    await teamStore.loadShops()
  } else if (typeof (teamStore as any).fetchShops === 'function') {
    await (teamStore as any).fetchShops()
  }
  await loadTeams()
  if (!userStore.user?.teamId && teams.value[0]?.id) {
    await loadShopsForTeam(teams.value[0].id)
  }
})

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

async function loadShopsForTeam(teamId: number) {
  try {
    const response = await apiTeamShop.getShopsByTeamId(teamId)
    dialogShops.value = Array.isArray(response.data) ? response.data : []
  } catch {
    dialogShops.value = null
  }
}

async function handleDialogTeamChange(teamId: number) {
  await Promise.all([loadShopsForTeam(teamId), loadTeamMembers(teamId)])
}

async function loadTasks() {
  isLoading.value = true
  try {
    const response = await taskApi.fetchTasks({
      page: pageRequest.value.page,
      size: pageRequest.value.size,
      status: statusFilter.value || undefined,
    })
    const payload = response.data as any
    tasks.value = Array.isArray(payload) ? payload : (payload?.content || [])
    totalCount.value = Array.isArray(payload) ? payload.length : (payload?.totalElements ?? tasks.value.length)
    if (selectedTask.value?.id) {
      const updated = tasks.value.find((item) => item.id === selectedTask.value?.id)
      if (updated) selectedTask.value = updated
    }
  } catch (error) {
    console.error('Error loading tasks:', error)
    $q.notify({ type: 'negative', message: t('task.manage.notify.fetchFailed') })
  } finally {
    isLoading.value = false
  }
}

function selectStatusFilter(status: string) {
  statusFilter.value = status
  pageRequest.value.page = 0
  void loadTasks()
}

function onPageChange(next: PageDTO) {
  pageRequest.value = { ...pageRequest.value, ...next }
  void loadTasks()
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
    shopId: activeShops.value?.[0]?.id ?? null,
    active: true,
    taskEmployees: []
  }
  dialogInitialMode.value = 'add'
  showManageDialog.value = true
}

async function openManageDialog(task: Task, mode: 'view' | 'edit' = 'view') {
  selectedTask.value = task
  dialogInitialMode.value = mode
  showManageDialog.value = true
  await Promise.all([
    loadPendingRequests(task.id),
    loadTeamMembers(task.teamId),
    task.teamId ? loadShopsForTeam(task.teamId) : Promise.resolve(),
  ])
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
    const response = await taskApi.getTaskEmployees(taskId)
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

async function handleCreateTask(newTask: Task) {
  isSubmitting.value = true
  try {
    await taskApi.createTask(newTask)
    showManageDialog.value = false
    await loadTasks()
    $q.notify({ type: 'positive', message: t('task.manage.notify.registerSuccess') })
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.registerFailed') })
  } finally {
    isSubmitting.value = false
  }
}

async function handleManagedTaskUpdate(updatedTask: Task) {
  isSubmitting.value = true
  try {
    await taskApi.updateTask(updatedTask)
    selectedTask.value = updatedTask
    showManageDialog.value = false
    await loadTasks()
    $q.notify({ type: 'positive', message: t('task.manage.notify.updateSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.updateFailed') })
  } finally {
    isSubmitting.value = false
  }
}

function confirmDelete(task: Task) {
  if (!task.id) return
  $q.dialog({
    title: t('task.deleteConfirmTitle'),
    message: t('task.deleteConfirmMessage', { title: task.title }),
    cancel: true,
    persistent: true,
    ok: { color: 'negative', label: t('common.delete') }
  }).onOk(() => {
    void handleDeleteTask(task)
  })
}

async function handleDeleteTask(task: Task) {
  if (!task.id) return
  isSubmitting.value = true
  try {
    await taskApi.deleteTask(task.id)
    showManageDialog.value = false
    await loadTasks()
    $q.notify({ type: 'positive', message: t('task.manage.notify.deleteSuccess') })
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.deleteFailed') })
  } finally {
    isSubmitting.value = false
  }
}

async function handleApproveRequest(request: JoinRequest) {
  try {
    await taskApi.approveJoinRequest({
      id: request.id,
      taskId: request.taskId,
      accountId: request.accountId,
      status: request.status,
    } as TaskEmployee)
    selectedTaskRequests.value = selectedTaskRequests.value.filter((item) => item.id !== request.id)
    $q.notify({ type: 'positive', message: t('task.manage.notify.approveSuccess') })
    await loadTasks()
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.approveFailed') })
  }
}

async function handleRejectRequest(request: JoinRequest) {
  try {
    await taskApi.rejectJoinRequest({
      id: request.id,
      taskId: request.taskId,
      accountId: request.accountId,
      status: request.status,
    } as TaskEmployee)
    selectedTaskRequests.value = selectedTaskRequests.value.filter((item) => item.id !== request.id)
    $q.notify({ type: 'positive', message: t('task.manage.notify.rejectSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.rejectFailed') })
  }
}

async function handleCompleteTask(task: Task) {
  if (!task?.id) return
  try {
    await taskApi.completeTask(task.id)
    showManageDialog.value = false
    await loadTasks()
    $q.notify({ type: 'positive', message: t('task.manage.notify.completeSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.completeFailed') })
  }
}

async function handleAssignEmployee(accountId: number) {
  if (!selectedTask.value?.id) return
  try {
    await taskApi.assignEmployee(selectedTask.value.id, accountId)
    await loadTasks()
    $q.notify({ type: 'positive', message: t('task.manage.notify.assignSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.assignFailed') })
  }
}

async function handleCancelTask(task: Task) {
  if (!task?.id) return
  try {
    await taskApi.updateTask({ ...task, status: TaskStatus.CANCELLED })
    await loadTasks()
    $q.notify({ type: 'positive', message: t('task.manage.notify.cancelSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.cancelFailed') })
  }
}

function formatDateRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  const sDate = date.formatDate(start, 'YYYY.MM.DD')
  const eDate = date.formatDate(end, 'YYYY.MM.DD')
  if (sDate === eDate) return `${sDate} ${date.formatDate(start, 'HH:mm')}-${date.formatDate(end, 'HH:mm')}`
  return `${sDate} - ${eDate}`
}
</script>
