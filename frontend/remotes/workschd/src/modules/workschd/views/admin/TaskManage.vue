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

    <WorkAlertSetup class="q-mb-md" />

    <q-pull-to-refresh :disable="!$q.screen.lt.md" @refresh="handlePullRefresh">
      <!-- Search, Sort, Date & Status Filter Bar -->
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

        <q-select
          v-model="sortOrder"
          :options="sortOptions"
          emit-value
          map-options
          outlined
          dense
          class="workschd-crud-bar__sort"
          :aria-label="t('task.manage.sortLabel')"
          @update:model-value="onSortChange"
        >
          <template #prepend>
            <q-icon name="sort" size="18px" />
          </template>
        </q-select>

        <!-- Date Quick Filter Chips -->
        <div class="workschd-crud-bar__chips" role="group" :aria-label="t('task.manage.dateFilterLabel')">
          <button
            v-for="opt in dateFilterChips"
            :key="opt.value"
            type="button"
            class="workschd-crud-chip workschd-crud-chip--subtle"
            :class="{ 'workschd-crud-chip--active': dateRangeFilter === opt.value }"
            @click="selectDateRange(opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>

        <!-- Status Filter Chips -->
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

        <!-- Urgent / Dispatch Quick Filter Chips -->
        <div class="workschd-crud-bar__chips" role="group" :aria-label="t('admin.needsAttention')">
          <button
            type="button"
            class="workschd-crud-chip workschd-crud-chip--warn"
            :class="{ 'workschd-crud-chip--active': onlyPending }"
            :aria-pressed="onlyPending"
            @click="toggleOnlyPending"
          >
            <q-icon name="how_to_reg" size="16px" aria-hidden="true" />
            <span>{{ t('task.manage.quickFilterPending', { count: pendingTaskCount }) }}</span>
          </button>
          <button
            type="button"
            class="workschd-crud-chip workschd-crud-chip--warn"
            :class="{ 'workschd-crud-chip--active': onlyUnderstaffed }"
            :aria-pressed="onlyUnderstaffed"
            @click="toggleOnlyUnderstaffed"
          >
            <q-icon name="group_add" size="16px" aria-hidden="true" />
            <span>{{ t('task.manage.quickFilterUnderstaffed', { count: understaffedTaskCount }) }}</span>
          </button>
        </div>
      </div>

      <!-- Skeleton Loading (Mobile) -->
      <div v-if="isLoading && tasks.length === 0 && $q.screen.lt.md" class="workschd-mobile-list q-mb-md">
        <div v-for="idx in 3" :key="idx" class="workschd-mobile-card">
          <q-skeleton type="text" width="65%" height="22px" />
          <q-skeleton type="text" width="45%" />
          <q-skeleton type="text" width="80%" class="q-mt-xs" />
          <q-skeleton type="rect" height="40px" class="q-mt-sm" />
        </div>
      </div>

      <!-- Empty State -->
      <div v-else-if="!isLoading && sortedFilteredTasks.length === 0" class="workschd-empty q-mb-md">
        <q-icon name="event_busy" size="40px" />
        <div>{{ t('task.manage.empty') }}</div>
        <q-btn
          v-if="hasActiveFilters"
          flat
          no-caps
          color="primary"
          class="workschd-btn-tonal q-mt-xs"
          icon="restart_alt"
          :label="t('task.manage.clearFilters')"
          @click="resetAllFilters"
        />
      </div>

      <!-- Mobile Card List -->
      <div v-else-if="$q.screen.lt.md" class="workschd-mobile-list q-mb-md">
        <div
          v-for="task in sortedFilteredTasks"
          :key="task.id"
          class="workschd-mobile-card workschd-mobile-card--interactive task-card"
          @click="openTaskDialog(task, 'view')"
        >
          <div class="workschd-mobile-card__header">
            <div class="min-width-0">
              <h3 class="workschd-mobile-card__title">{{ task.title }}</h3>
              <p v-if="task.description" class="workschd-mobile-card__subtitle">{{ task.description }}</p>
            </div>
            <div class="row items-center no-wrap q-gutter-xs">
              <q-chip
                v-if="pendingRequestsFor(task).length > 0"
                dense
                clickable
                color="orange"
                text-color="white"
                size="sm"
                icon="how_to_reg"
                @click.stop="toggleInlinePending(task.id)"
              >
                {{ t('task.manage.pendingBadge', { count: pendingRequestsFor(task).length }) }}
              </q-chip>
              <q-chip
                :color="getTaskStatusColor(task.status)"
                text-color="white"
                dense
                size="sm"
              >
                {{ getTaskStatusLabel(task.status) }}
              </q-chip>
            </div>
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

          <!-- Inline One-Tap Pending Approval Drawer -->
          <div
            v-if="expandedPendingTaskId === task.id && pendingRequestsFor(task).length > 0"
            class="workschd-inline-pending"
            @click.stop
          >
            <div class="workschd-inline-pending__title">
              {{ t('task.manage.inlineApprovalTitle') }}
            </div>
            <div
              v-for="req in pendingRequestsFor(task)"
              :key="req.id"
              class="workschd-inline-pending__row"
            >
              <span class="text-weight-medium ellipsis">{{ req.workerName }}</span>
              <div class="row items-center no-wrap q-gutter-xs">
                <q-btn
                  unelevated
                  dense
                  no-caps
                  color="positive"
                  icon="check"
                  :label="t('task.dialog.approve')"
                  @click="handleApproveRequest(req)"
                />
                <q-btn
                  outline
                  dense
                  no-caps
                  color="negative"
                  icon="close"
                  :label="t('task.dialog.reject')"
                  @click="handleRejectRequest(req)"
                />
              </div>
            </div>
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
                v-if="canQuickComplete(task)"
                flat
                round
                color="positive"
                icon="check_circle"
                :aria-label="t('task.complete')"
                @click="confirmCompleteTask(task)"
              />
              <q-btn
                flat
                round
                color="primary"
                icon="content_copy"
                :aria-label="t('task.manage.duplicate')"
                @click="duplicateTask(task)"
              />
              <q-btn
                flat
                round
                color="secondary"
                icon="edit"
                :aria-label="t('common.edit')"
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
          :rows="sortedFilteredTasks"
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
              <div class="row items-center q-gutter-xs no-wrap">
                <span class="clickable-cell text-weight-medium task-row-trigger">{{ props.row.title }}</span>
                <q-chip
                  v-if="pendingRequestsFor(props.row).length > 0"
                  dense
                  color="orange"
                  text-color="white"
                  size="xs"
                >
                  {{ t('task.manage.pendingBadge', { count: pendingRequestsFor(props.row).length }) }}
                </q-chip>
              </div>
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
            <q-td :props="props" class="no-wrap">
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
                v-if="canQuickComplete(props.row)"
                flat
                dense
                round
                icon="check_circle"
                color="positive"
                :aria-label="t('task.complete')"
                @click.stop="confirmCompleteTask(props.row)"
              >
                <q-tooltip>{{ t('task.complete') }}</q-tooltip>
              </q-btn>
              <q-btn
                flat
                dense
                round
                icon="content_copy"
                color="teal"
                :aria-label="t('task.manage.duplicate')"
                @click.stop="duplicateTask(props.row)"
              >
                <q-tooltip>{{ t('task.manage.duplicate') }}</q-tooltip>
              </q-btn>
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
    </q-pull-to-refresh>

    <!-- Mobile Quick Create FAB -->
    <div v-if="$q.screen.lt.md" class="workschd-mobile-fab">
      <q-btn
        fab
        color="primary"
        icon="add"
        :aria-label="t('task.manage.registerTask')"
        @click="openAddTaskDialog"
      />
    </div>

    <!-- Unified Task Dialog -->
    <TaskDialog
      v-model="showTaskDialog"
      :task="selectedTask"
      :initial-mode="dialogInitialMode"
      :teams="teams"
      :shops="activeShops"
      :requests="selectedTaskRequests"
      :teamMembers="teamMembers"
      :existing-tasks="tasks"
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
import { ref, onMounted, onBeforeUnmount, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar, date } from 'quasar'
import { useI18n } from 'vue-i18n'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import WorkAlertSetup from '@/modules/workschd/components/WorkAlertSetup.vue'
import TaskDialog from '@/modules/workschd/components/dialog/TaskDialog.vue'
import { Pagination } from 'host/ui'
import { useUserStore } from '@/stores/common/store_user'
import { useTeamStore } from '@/modules/workschd/store/store_team'
import apiTask from '@/modules/workschd/api/api-task'
import apiTeam, { TeamDTO } from '@/modules/workschd/api/api-team'
import apiTeamShop, { Shop } from '@/modules/workschd/api/api-team-shop'
import { PageDTO } from '@/api/common/api-common'
import { Task, TaskEmployee, JoinRequest } from '@/types/workschd/task'
import { TaskStatus, RequestStatus, getTaskStatusLabel, getTaskStatusColor } from '@/types/workschd/status'
import { withPlaceNames } from '@/modules/workschd/utils/task-place-names'

type DateRangeKey = 'all' | 'today' | 'tomorrow' | 'week'
type SortKey = 'created_desc' | 'start_asc' | 'understaffed'

const $q = useQuasar()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const teamStore = useTeamStore()

const tasks = ref<Task[]>([])
const totalCount = ref(0)
const isLoading = ref(false)
const searchQuery = ref('')
const statusFilter = ref<string>('')
const dateRangeFilter = ref<DateRangeKey>('all')
const sortOrder = ref<SortKey>('created_desc')
const onlyPending = ref(false)
const onlyUnderstaffed = ref(false)
const pageRequest = ref<PageDTO>({ page: 0, size: 20 })
const expandedPendingTaskId = ref<number | null>(null)
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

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

const sortOptions = computed(() => [
  { label: t('task.manage.sort.newest'), value: 'created_desc' as SortKey },
  { label: t('task.manage.sort.startSoon'), value: 'start_asc' as SortKey },
  { label: t('task.manage.sort.understaffed'), value: 'understaffed' as SortKey },
])

const dateFilterChips = computed(() => [
  { label: t('task.manage.dateRange.all'), value: 'all' as DateRangeKey },
  { label: t('task.manage.dateRange.today'), value: 'today' as DateRangeKey },
  { label: t('task.manage.dateRange.tomorrow'), value: 'tomorrow' as DateRangeKey },
  { label: t('task.manage.dateRange.week'), value: 'week' as DateRangeKey },
])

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

function pendingRequestsFor(task: any): JoinRequest[] {
  const list = Array.isArray(task?.taskEmployees) ? task.taskEmployees : []
  return list
    .filter((employee: any) => employee.status === RequestStatus.PENDING)
    .map((employee: any) => ({
      id: employee.id,
      taskId: employee.taskId ?? task.id,
      accountId: employee.accountId,
      workerName: employee.account?.username || employee.accountName || `#${employee.accountId}`,
      requestDate: employee.appliedAt || employee.requestDate || '',
      status: employee.status,
    }))
}

function toggleInlinePending(taskId?: number) {
  if (!taskId) return
  expandedPendingTaskId.value = expandedPendingTaskId.value === taskId ? null : taskId
}

function canQuickComplete(task: Task): boolean {
  return task.status !== TaskStatus.COMPLETED && task.status !== TaskStatus.CANCELLED
}

function formatDateRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  const sDate = date.formatDate(start, 'MM.DD')
  const eDate = date.formatDate(end, 'MM.DD')
  const sTime = date.formatDate(start, 'HH:mm')
  const eTime = date.formatDate(end, 'HH:mm')
  return sDate === eDate ? `${sDate} ${sTime}-${eTime}` : `${sDate} ${sTime} ~ ${eDate} ${eTime}`
}

function matchesDateRange(task: Task): boolean {
  if (dateRangeFilter.value === 'all') return true
  if (!task.startDateTime) return false
  const start = new Date(task.startDateTime)
  if (Number.isNaN(start.getTime())) return false

  const now = new Date()
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const tomorrowStart = new Date(dayStart.getTime() + 86400000)
  const dayAfterTomorrow = new Date(dayStart.getTime() + 2 * 86400000)
  const weekEnd = new Date(dayStart.getTime() + 7 * 86400000)

  if (dateRangeFilter.value === 'today') {
    return start >= dayStart && start < tomorrowStart
  }
  if (dateRangeFilter.value === 'tomorrow') {
    return start >= tomorrowStart && start < dayAfterTomorrow
  }
  if (dateRangeFilter.value === 'week') {
    return start >= dayStart && start < weekEnd
  }
  return true
}

function isUnderstaffedTask(task: Task): boolean {
  if (task.status === TaskStatus.COMPLETED || task.status === TaskStatus.CANCELLED || task.status === TaskStatus.CLOSED) {
    return false
  }
  return (task.currentWorkerCount ?? 0) < (task.workerCount ?? 0)
}

const pendingTaskCount = computed(() => tasks.value.filter((task) => pendingRequestsFor(task).length > 0).length)
const understaffedTaskCount = computed(() => tasks.value.filter(isUnderstaffedTask).length)
const hasActiveFilters = computed(() =>
  Boolean(searchQuery.value.trim() || statusFilter.value || dateRangeFilter.value !== 'all' || onlyPending.value || onlyUnderstaffed.value)
)

function getDateRangeBounds(range: DateRangeKey): { startDate?: string; endDate?: string } {
  if (range === 'all') return {}
  const now = new Date()
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dayEnd = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)

  if (range === 'today') {
    return { startDate: dayStart.toISOString(), endDate: dayEnd(dayStart).toISOString() }
  }
  if (range === 'tomorrow') {
    const tomorrow = new Date(dayStart.getTime() + 86400000)
    return { startDate: tomorrow.toISOString(), endDate: dayEnd(tomorrow).toISOString() }
  }
  if (range === 'week') {
    const weekEnd = new Date(dayStart.getTime() + 6 * 86400000)
    return { startDate: dayStart.toISOString(), endDate: dayEnd(weekEnd).toISOString() }
  }
  return {}
}

const sortedFilteredTasks = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const list = tasks.value.filter((task) => {
    if (statusFilter.value && task.status !== statusFilter.value) return false
    if (!matchesDateRange(task)) return false
    if (onlyPending.value && pendingRequestsFor(task).length === 0) return false
    if (onlyUnderstaffed.value && !isUnderstaffedTask(task)) return false
    if (!q) return true
    return (task.title || '').toLowerCase().includes(q)
      || (task.description || '').toLowerCase().includes(q)
      || resolveShopName(task).toLowerCase().includes(q)
      || resolveTeamName(task).toLowerCase().includes(q)
  })

  if (sortOrder.value === 'start_asc') {
    return [...list].sort((a, b) => new Date(a.startDateTime || 0).getTime() - new Date(b.startDateTime || 0).getTime())
  }
  if (sortOrder.value === 'understaffed') {
    return [...list].sort((a, b) => {
      const gapA = (a.workerCount ?? 0) - (a.currentWorkerCount ?? 0)
      const gapB = (b.workerCount ?? 0) - (b.currentWorkerCount ?? 0)
      return gapB - gapA
    })
  }
  return list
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

function syncQueryToUrl() {
  if (!router?.replace || !route) return
  const nextQuery: Record<string, string> = {}
  if (statusFilter.value) nextQuery.status = statusFilter.value
  if (searchQuery.value.trim()) nextQuery.q = searchQuery.value.trim()
  if (dateRangeFilter.value !== 'all') nextQuery.dateRange = dateRangeFilter.value
  if (sortOrder.value !== 'created_desc') nextQuery.sort = sortOrder.value
  if (pageRequest.value.page > 0) nextQuery.page = String(pageRequest.value.page + 1)
  void router.replace({ query: nextQuery }).catch(() => undefined)
}

function selectStatusFilter(status: string) {
  statusFilter.value = status
  pageRequest.value.page = 0
  syncQueryToUrl()
  void loadGridData()
}

function selectDateRange(range: DateRangeKey) {
  dateRangeFilter.value = range
  pageRequest.value.page = 0
  syncQueryToUrl()
  void loadGridData()
}

function toggleOnlyPending() {
  onlyPending.value = !onlyPending.value
}

function toggleOnlyUnderstaffed() {
  onlyUnderstaffed.value = !onlyUnderstaffed.value
}

function resetAllFilters() {
  searchQuery.value = ''
  statusFilter.value = ''
  dateRangeFilter.value = 'all'
  onlyPending.value = false
  onlyUnderstaffed.value = false
  pageRequest.value.page = 0
  syncQueryToUrl()
  void loadGridData()
}

function onSortChange() {
  syncQueryToUrl()
  if (sortOrder.value === 'start_asc' || sortOrder.value === 'created_desc') {
    void loadGridData()
  }
}

function onPageChange(next: PageDTO) {
  pageRequest.value = { ...pageRequest.value, ...next }
  syncQueryToUrl()
  void loadGridData()
}

async function handlePullRefresh(done: () => void) {
  try {
    await loadGridData()
  } finally {
    done()
  }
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

async function duplicateTask(task: Task) {
  const teamId = task.teamId || userStore.user?.teamId || teams.value[0]?.id || 0
  if (teamId) {
    await loadShopsForTeam(teamId)
  }
  const shiftDate = (iso?: string, fallbackTime = '09:00') => {
    const parsed = iso ? new Date(iso) : new Date()
    if (Number.isNaN(parsed.getTime())) {
      const tomorrow = new Date(Date.now() + 86400000)
      return `${date.formatDate(tomorrow, 'YYYY-MM-DD')}T${fallbackTime}`
    }
    const nextDay = new Date(parsed.getTime() + 86400000)
    return date.formatDate(nextDay, 'YYYY-MM-DDTHH:mm')
  }
  selectedTask.value = {
    title: task.title,
    description: task.description || '',
    workerCount: task.workerCount || 1,
    startDateTime: shiftDate(task.startDateTime, '09:00'),
    endDateTime: shiftDate(task.endDateTime, '18:00'),
    status: TaskStatus.OPEN,
    teamId,
    shopId: task.shopId ?? activeShops.value[0]?.id ?? null,
    active: true,
    taskEmployees: [],
  }
  dialogInitialMode.value = 'add'
  showTaskDialog.value = true
  $q.notify({ type: 'info', message: t('task.manage.notify.duplicateReady'), timeout: 1800 })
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
    if (selectedTask.value?.id === taskId) {
      selectedTask.value = { ...selectedTask.value, taskEmployees: employees }
    }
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
    const dateBounds = getDateRangeBounds(dateRangeFilter.value)
    const response = await apiTask.fetchTasks({
      page: pageRequest.value.page,
      size: pageRequest.value.size,
      status: statusFilter.value || undefined,
      search: searchQuery.value.trim() || undefined,
      startDate: dateBounds.startDate,
      endDate: dateBounds.endDate,
      sort: sortOrder.value === 'start_asc' ? 'start_asc' : undefined,
    })
    const payload = response.data as any
    const rows = Array.isArray(payload) ? payload : (payload?.content ?? [])
    tasks.value = rows.map(withPlaceNames)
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
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.approveFailed') })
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
    await loadGridData()
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.rejectFailed') })
  }
}

async function handleAssignEmployee(accountId: number) {
  if (!selectedTask.value?.id) return
  try {
    await apiTask.assignEmployee(selectedTask.value.id, accountId)
    await loadGridData()
    $q.notify({ type: 'positive', message: t('task.manage.notify.assignSuccess') })
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.assignFailed') })
  }
}

function confirmCompleteTask(task: Task) {
  if (!task?.id) return
  $q.dialog({
    title: t('task.manage.completeConfirmTitle'),
    message: t('task.manage.completeConfirmMessage', { title: task.title }),
    cancel: true,
    persistent: true,
    ok: { color: 'positive', label: t('task.complete') }
  }).onOk(() => {
    void handleCompleteTask(task)
  })
}

async function handleCompleteTask(task: Task) {
  if (!task?.id) return
  try {
    await apiTask.completeTask(task.id)
    await loadGridData()
    showTaskDialog.value = false
    $q.notify({ type: 'positive', message: t('task.manage.notify.completeSuccess') })
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.completeFailed') })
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
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.joinFailed') })
  }
}

async function confirmCancel(task: Task) {
  if (!task || !task.id) return
  try {
    const updatedTask = { ...task, status: TaskStatus.CANCELLED }
    await apiTask.updateTask(updatedTask)
    await loadGridData()
    showTaskDialog.value = false
    if (selectedTask.value && selectedTask.value.id === task.id) {
      selectedTask.value = updatedTask
    }
    $q.notify({ type: 'positive', message: t('task.manage.notify.cancelSuccess') })
  } catch (error: any) {
    $q.notify({ type: 'negative', message: error?.response?.data?.message || t('task.manage.notify.cancelFailed') })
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

watch(searchQuery, () => {
  syncQueryToUrl()
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    pageRequest.value.page = 0
    void loadGridData()
  }, 300)
})

onBeforeUnmount(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
})

function restoreQueryState() {
  const q = route?.query
  if (!q) return
  if (typeof q.status === 'string') statusFilter.value = q.status
  if (typeof q.q === 'string') searchQuery.value = q.q
  if (q.dateRange === 'today' || q.dateRange === 'tomorrow' || q.dateRange === 'week' || q.dateRange === 'all') {
    dateRangeFilter.value = q.dateRange
  }
  if (q.sort === 'start_asc' || q.sort === 'understaffed' || q.sort === 'created_desc') {
    sortOrder.value = q.sort
  }
  const pageNum = Number(q.page)
  if (Number.isFinite(pageNum) && pageNum > 1) {
    pageRequest.value.page = pageNum - 1
  }
}

async function openTaskFromQuery() {
  const taskId = Number(route?.query?.taskId)
  if (!Number.isFinite(taskId) || taskId <= 0) return
  let match = tasks.value.find((item) => item.id === taskId)
  if (!match && typeof apiTask.fetchTaskById === 'function') {
    try {
      const res = await apiTask.fetchTaskById(taskId)
      match = withPlaceNames(res.data)
    } catch {
      return
    }
  }
  if (match) await openTaskDialog(match, 'view')
}

watch(() => route?.query?.taskId, () => {
  void openTaskFromQuery()
})

onMounted(async () => {
  restoreQueryState()
  await Promise.all([loadGridData(), loadTeamShops(), loadTeams()])
  if (!userStore.user?.teamId && teams.value[0]?.id) {
    await loadShopsForTeam(teams.value[0].id)
  }
  await openTaskFromQuery()
})
</script>
