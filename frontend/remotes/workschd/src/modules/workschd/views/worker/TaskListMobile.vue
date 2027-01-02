<template>
  <WorkschdPage :title="t('taskList.pageTitle')" :subtitle="t('taskList.pageSubtitle')" test-id="worker-task-list-page">
    <template #actions>
      <q-btn
        flat
        round
        dense
        color="grey-7"
        icon="refresh"
        :aria-label="t('team.manage.refreshTeams')"
        :loading="isLoading"
        @click="refreshAll"
      />
      <q-btn
        v-if="canManageTasks"
        class="workschd-btn"
        unelevated
        no-caps
        dense
        :label="t('taskList.adminManage')"
        :to="{ name: 'TaskManage' }"
      />
    </template>

    <WorkAlertSetup v-if="viewMode === 'list'" class="q-mb-md" />

    <q-pull-to-refresh :disable="!$q.screen.lt.md" @refresh="handlePullRefresh">
      <!-- Mobile-friendly Controls -->
      <div class="workschd-worker-controls">
        <div class="workschd-worker-controls__toggles">
          <div class="workschd-segmented" role="group" :aria-label="t('taskList.viewList')">
            <button
              v-for="opt in viewModeOptions"
              :key="opt.value"
              type="button"
              class="workschd-segmented__btn"
              :class="{ 'workschd-segmented__btn--active': viewMode === opt.value }"
              :aria-pressed="viewMode === opt.value"
              @click="viewMode = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
          <div class="workschd-segmented" role="group" :aria-label="t('taskList.filterAllTasks')">
            <button
              v-for="opt in requestFilterOptions"
              :key="opt.value"
              type="button"
              class="workschd-segmented__btn"
              :class="{ 'workschd-segmented__btn--active': requestFilter === opt.value }"
              :aria-pressed="requestFilter === opt.value"
              @click="requestFilter = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <template v-if="viewMode === 'list'">
          <q-input
            v-model="searchQuery"
            outlined
            dense
            clearable
            :placeholder="t('taskList.searchPlaceholder')"
            class="workschd-crud-bar__search"
          >
            <template #prepend>
              <q-icon name="search" size="18px" />
            </template>
          </q-input>

          <div class="workschd-crud-bar__chips" role="group" :aria-label="t('taskList.statusFilter')">
            <button
              type="button"
              class="workschd-crud-chip"
              :class="{ 'workschd-crud-chip--active': statusFilter === '' }"
              @click="statusFilter = ''"
            >
              {{ t('taskList.all') }}
            </button>
            <button
              v-for="status in statusOptions"
              :key="status.value"
              type="button"
              class="workschd-crud-chip"
              :class="{ 'workschd-crud-chip--active': statusFilter === status.value }"
              @click="statusFilter = status.value"
            >
              {{ status.label }}
            </button>
          </div>
        </template>
      </div>

      <!-- Calendar View (Week Navigation + Rich Day Cards) -->
      <div v-if="viewMode === 'calendar'" class="q-mb-md workschd-task-calendar">
        <div class="workschd-calendar-nav">
          <q-btn
            flat
            round
            dense
            icon="chevron_left"
            :aria-label="t('taskList.prevWeek')"
            @click="shiftCalendarWeek(-1)"
          />
          <span class="workschd-calendar-nav__label">{{ calendarWeekLabel }}</span>
          <q-btn
            v-if="!isViewingCurrentCalendarWeek"
            flat
            dense
            no-caps
            color="primary"
            :label="t('taskList.today')"
            @click="resetCalendarWeek"
          />
          <q-btn
            flat
            round
            dense
            icon="chevron_right"
            :aria-label="t('taskList.nextWeek')"
            @click="shiftCalendarWeek(1)"
          />
        </div>

        <div class="workschd-task-calendar__list">
          <q-card
            v-for="day in calendarDayModels"
            :key="day.dateKey"
            flat
            bordered
            class="workschd-task-calendar__day worker-task-calendar-card"
            :class="{ 'workschd-task-calendar__day--today': day.isToday }"
          >
            <div class="workschd-task-calendar__day-label">
              {{ formatCalendarDayLabel(day.date) }}
            </div>
            <div v-if="filteredCalendarTasksOnDay(day.date).length === 0" class="workschd-calendar-empty">
              {{ t('taskList.emptyDay') }}
            </div>
            <div v-else class="workschd-calendar-items">
              <button
                v-for="task in filteredCalendarTasksOnDay(day.date)"
                :key="task.id"
                type="button"
                class="workschd-calendar-item"
                @click="showTaskDetails(task)"
              >
                <div class="workschd-calendar-item__main">
                  <div class="workschd-calendar-item__title">{{ task.title }}</div>
                  <div class="workschd-calendar-item__time">
                    {{ formatTimeRange(task.startDateTime, task.endDateTime) }}
                    <span v-if="task.shopName"> · {{ task.shopName }}</span>
                  </div>
                </div>
                <div class="row items-center no-wrap q-gutter-xs">
                  <q-chip
                    v-if="getTaskRequestStatus(task.id)"
                    :color="getRequestStatusColor(getTaskRequestStatus(task.id))"
                    text-color="white"
                    dense
                    size="sm"
                  >
                    {{ getRequestStatusLabel(getTaskRequestStatus(task.id)) }}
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
              </button>
            </div>
          </q-card>
        </div>
      </div>

      <!-- List View -->
      <div v-else>
        <!-- Skeleton Loading -->
        <div v-if="isLoading && tasks.length === 0" class="workschd-mobile-list q-mb-md">
          <div v-for="idx in 3" :key="idx" class="workschd-mobile-card">
            <q-skeleton type="text" width="60%" height="22px" />
            <q-skeleton type="text" width="45%" />
            <q-skeleton type="text" width="75%" class="q-mt-xs" />
            <q-skeleton type="rect" height="44px" class="q-mt-sm" />
          </div>
        </div>

        <!-- Empty State -->
        <div v-else-if="!isLoading && filteredTasksForView.length === 0" class="workschd-empty q-mb-md">
          <q-icon name="event_busy" size="40px" />
          <div>{{ requestFilter === 'mine' ? t('taskList.emptyMine') : t('taskList.empty') }}</div>
        </div>

        <!-- Mobile-First Task Cards -->
        <div v-else class="workschd-mobile-list q-mb-md">
          <div
            v-for="task in filteredTasksForView"
            :key="task.id"
            class="workschd-mobile-card workschd-mobile-card--interactive workschd-worker-card"
            @click="showTaskDetails(task)"
          >
            <div class="workschd-mobile-card__header q-mb-none">
              <div class="min-width-0">
                <h3 class="workschd-mobile-card__title">{{ task.title }}</h3>
                <p v-if="task.description" class="workschd-mobile-card__subtitle">{{ task.description }}</p>
              </div>
              <div class="workschd-worker-card__badges">
                <q-chip
                  v-if="hasOverlapConflict(task)"
                  color="orange"
                  text-color="white"
                  dense
                  size="sm"
                  icon="warning_amber"
                >
                  {{ t('taskList.conflictBadge') }}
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

            <div class="workschd-mobile-card__meta q-mb-none">
              <span class="workschd-mobile-card__meta-item">
                <q-icon name="event" size="16px" />
                {{ formatDateRange(task.startDateTime, task.endDateTime) }}
              </span>
              <span class="workschd-mobile-card__meta-item">
                <q-icon name="schedule" size="16px" />
                {{ formatTimeRange(task.startDateTime, task.endDateTime) }}
              </span>
              <span class="workschd-mobile-card__meta-item">
                <q-icon name="store" size="16px" />
                {{ task.shopName || 'N/A' }}
              </span>
              <span class="workschd-mobile-card__meta-item">
                <q-icon name="groups" size="16px" />
                {{ t('taskList.teamLabel', { name: task.teamName || 'N/A' }) }}
              </span>
              <span class="workschd-mobile-card__meta-item">
                <q-icon name="group" size="16px" />
                {{ t('taskList.workerCount', { current: task.currentWorkerCount ?? task.taskEmployees?.length ?? 0, total: task.workerCount }) }}
              </span>
            </div>

            <div class="workschd-worker-card__footer" @click.stop>
              <div class="row items-center q-gutter-xs">
                <q-chip
                  v-if="getTaskRequestStatus(task.id)"
                  :color="getRequestStatusColor(getTaskRequestStatus(task.id))"
                  text-color="white"
                  dense
                  size="sm"
                >
                  {{ getRequestStatusLabel(getTaskRequestStatus(task.id)) }}
                </q-chip>
                <span v-if="canCheckOut(task)" class="workschd-page__meta">
                  {{ t('taskList.checkedInAt', { time: formatDateTime(getMyTaskEmployee(task)?.joinedAt) }) }}
                </span>
                <span v-else-if="hasCompletedAttendance(task)" class="workschd-page__meta">
                  {{ t('taskList.checkedInAt', { time: formatDateTime(getMyTaskEmployee(task)?.joinedAt) }) }}
                  · {{ t('taskList.checkedOutAt', { time: formatDateTime(getMyTaskEmployee(task)?.leftAt) }) }}
                </span>
              </div>

              <div class="row items-center q-gutter-xs">
                <q-btn
                  v-if="canCheckIn(task)"
                  color="positive"
                  class="workschd-attendance-btn"
                  :label="t('taskList.checkIn')"
                  icon="login"
                  unelevated
                  no-caps
                  :loading="attendanceBusyId === getMyTaskEmployee(task)?.id"
                  :disable="attendanceBusyId !== null"
                  data-testid="worker-check-in-btn"
                  @click="handleCheckIn(task)"
                />
                <q-btn
                  v-else-if="canCheckOut(task)"
                  color="negative"
                  class="workschd-attendance-btn"
                  :label="t('taskList.checkOut')"
                  icon="logout"
                  unelevated
                  no-caps
                  :loading="attendanceBusyId === getMyTaskEmployee(task)?.id"
                  :disable="attendanceBusyId !== null"
                  data-testid="worker-check-out-btn"
                  @click="handleCheckOut(task)"
                />
                <q-btn
                  v-else-if="canRequestToJoin(task)"
                  class="worker-join-btn"
                  :label="t('taskList.joinRequest')"
                  unelevated
                  no-caps
                  @click="confirmJoinRequest(task)"
                />
                <q-btn
                  v-if="getTaskRequestStatus(task.id) === RequestStatus.PENDING"
                  flat
                  dense
                  no-caps
                  color="negative"
                  :label="t('taskList.cancelRequest')"
                  @click="cancelPendingRequest(task.id)"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Pagination controls -->
        <div v-if="totalPages > 1" class="row justify-center q-mt-md">
          <q-pagination
            v-model="currentPage"
            :max="totalPages"
            direction-links
            boundary-links
            :max-pages="3"
            color="primary"
          />
        </div>
      </div>
    </q-pull-to-refresh>

    <!-- Consolidated Task Dialog -->
    <TaskDialog
      v-model="showTaskDialog"
      :task="selectedTask"
      :my-task-employee="selectedMyTaskEmployee"
      :is-submitting="isSubmitting"
      @join-request="submitJoinRequest"
      @cancel="submitCancel"
      @cancel-request="handleDialogCancelRequest"
      @check-in="handleCheckIn"
      @check-out="handleCheckOut"
    />
  </WorkschdPage>
</template>

<script setup lang="ts">
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useQuasar, date } from 'quasar'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/common/store_user'
import taskApi from '@/modules/workschd/api/api-task'
import { Task, TaskEmployee } from '@/types/workschd/task'
import {
  TaskStatus,
  RequestStatus,
  getTaskStatusLabel,
  getTaskStatusColor,
  getRequestStatusLabel,
  getRequestStatusColor
} from '@/types/workschd/status'
import { useI18n } from 'vue-i18n'
import TaskDialog from '@/modules/workschd/components/dialog/TaskDialog.vue'
import WorkAlertSetup from '@/modules/workschd/components/WorkAlertSetup.vue'
import { withPlaceNames } from '@/modules/workschd/utils/task-place-names'
import {
  addWeeks,
  daysOfCurrentWeek,
  endOfLocalDay,
  isCurrentWeekMonday,
  mondayOfWeek,
  startOfLocalDay,
  sundayOfWeek,
  tasksOnDay,
} from '@/modules/workschd/utils/task-calendar'
import { findWorkerScheduleConflicts } from '@/modules/workschd/utils/task-workflow'

const { t, locale } = useI18n()
const route = useRoute()
const $q = useQuasar()
const userStore = useUserStore()
const { user } = storeToRefs(userStore)
const canManageTasks = computed(() =>
  Boolean(userStore.rbacProfile?.permissions?.includes('workschd_tasks_admin') || userStore.rbacProfile?.isSuperAdmin)
)

// Pagination state
const currentPage = ref(1)
const pageSize = ref(10)
const totalPages = ref(1)
const totalItems = ref(0)

// Query parameters for API calls
const queryParams = ref({
  page: 0,
  size: 10,
  search: undefined as string | undefined,
  status: undefined as string | undefined,
  accountId: undefined as number | undefined
})

// Tasks state
const tasks = ref<Task[]>([])
const isLoading = ref(false)
const searchQuery = ref('')
const statusFilter = ref('')
const userRequests = ref<any[]>([])
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

// Dialog state
const showTaskDialog = ref(false)
const selectedTask = ref<Task | null>(null)
const isSubmitting = ref(false)
const attendanceBusyId = ref<number | null>(null)

const selectedMyTaskEmployee = computed<TaskEmployee | null>(() =>
  selectedTask.value ? getMyTaskEmployee(selectedTask.value) : null
)

// Status options for filtering (complete lifecycle)
const statusOptions = computed(() => [
  { label: getTaskStatusLabel(TaskStatus.OPEN), value: TaskStatus.OPEN },
  { label: getTaskStatusLabel(TaskStatus.SCHEDULED), value: TaskStatus.SCHEDULED },
  { label: getTaskStatusLabel(TaskStatus.IN_PROGRESS), value: TaskStatus.IN_PROGRESS },
  { label: getTaskStatusLabel(TaskStatus.CLOSED), value: TaskStatus.CLOSED },
  { label: getTaskStatusLabel(TaskStatus.COMPLETED), value: TaskStatus.COMPLETED },
  { label: getTaskStatusLabel(TaskStatus.CANCELLED), value: TaskStatus.CANCELLED },
])

const viewMode = ref<'list' | 'calendar'>('list')
const requestFilter = ref<'all' | 'mine'>('all')
const viewModeOptions = computed(() => [
  { label: t('taskList.viewList'), value: 'list' as const },
  { label: t('taskList.viewCalendar'), value: 'calendar' as const },
])
const requestFilterOptions = computed(() => [
  { label: t('taskList.filterAllTasks'), value: 'all' as const },
  { label: t('taskList.filterMyRequests'), value: 'mine' as const },
])

// Calendar week state
const calendarWeekMonday = ref(mondayOfWeek())
const calendarTasks = ref<Task[]>([])
const calendarDayModels = computed(() => daysOfCurrentWeek(calendarWeekMonday.value))
const isViewingCurrentCalendarWeek = computed(() => isCurrentWeekMonday(calendarWeekMonday.value))

const calendarWeekLabel = computed(() => {
  const start = calendarWeekMonday.value
  const end = sundayOfWeek(start)
  return `${date.formatDate(start, 'MM.DD')} ~ ${date.formatDate(end, 'MM.DD')}`
})

function shiftCalendarWeek(delta: number) {
  calendarWeekMonday.value = addWeeks(calendarWeekMonday.value, delta)
  void loadCalendarTasks()
}

function resetCalendarWeek() {
  calendarWeekMonday.value = mondayOfWeek()
  void loadCalendarTasks()
}

async function loadCalendarTasks() {
  const days = calendarDayModels.value
  try {
    const response = await taskApi.fetchTasksForWorker({
      startDate: startOfLocalDay(days[0].date).toISOString(),
      endDate: endOfLocalDay(days[days.length - 1].date).toISOString(),
      size: 200,
    })
    const data = response.data as { content?: Task[] }
    const rows = data?.content ?? (response.data as Task[])
    calendarTasks.value = Array.isArray(rows) ? rows.map(withPlaceNames) : []
  } catch {
    calendarTasks.value = []
  }
}

function filteredCalendarTasksOnDay(d: Date): Task[] {
  const dayTasks = tasksOnDay(calendarTasks.value, d)
  if (requestFilter.value === 'mine') {
    return dayTasks.filter((task) => Boolean(getTaskRequestStatus(task.id)))
  }
  return dayTasks
}

function formatCalendarDayLabel(d: Date) {
  return `${date.formatDate(d, 'MM.DD')} (${d.toLocaleDateString(locale.value, { weekday: 'short' })})`
}

// Worker's active (PENDING/APPROVED) tasks for schedule conflict detection
const myActiveShiftTasks = computed(() => {
  const activeRequestTaskIds = new Set<number>()
  const fromRequests: Array<{ id?: number; title?: string; startDateTime?: string; endDateTime?: string; status?: string }> = []
  for (const req of userRequests.value) {
    if (req.status === RequestStatus.APPROVED || req.status === RequestStatus.PENDING) {
      if (req.taskId) activeRequestTaskIds.add(Number(req.taskId))
      if (req.task?.startDateTime && req.task?.endDateTime) {
        fromRequests.push(req.task)
      }
    }
  }
  const knownIds = new Set(fromRequests.map((t) => Number(t.id)))
  for (const task of [...tasks.value, ...calendarTasks.value]) {
    if (task.id && activeRequestTaskIds.has(Number(task.id)) && !knownIds.has(Number(task.id))) {
      fromRequests.push(task)
      knownIds.add(Number(task.id))
    }
  }
  return fromRequests
})

function conflictsForTask(task: Task) {
  if (!canRequestToJoin(task)) return []
  return findWorkerScheduleConflicts(task, myActiveShiftTasks.value)
}

function hasOverlapConflict(task: Task): boolean {
  return conflictsForTask(task).length > 0
}

async function openTaskFromQuery() {
  const raw = route.query.taskId
  if (!raw) return
  const id = Number(raw)
  if (!Number.isFinite(id)) return
  let task = tasks.value.find((row) => row.id === id)
  if (!task) {
    try {
      const res = await taskApi.fetchTaskById(id)
      task = withPlaceNames(res.data)
    } catch {
      return
    }
  }
  showTaskDetails(task)
}

async function refreshAll() {
  updateQueryParams()
  await Promise.all([
    loadTasks(),
    loadCalendarTasks(),
    user.value?.accountId ? loadUserTaskRequests() : Promise.resolve(),
  ])
}

async function handlePullRefresh(done: () => void) {
  try {
    await refreshAll()
  } finally {
    done()
  }
}

onMounted(async () => {
  await refreshAll()
  await openTaskFromQuery()
})

onBeforeUnmount(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
})

watch(() => route.query.taskId, () => {
  void openTaskFromQuery()
})

watch(viewMode, (mode) => {
  if (mode === 'calendar') void loadCalendarTasks()
})

watch(currentPage, () => {
  updateQueryParams()
  void loadTasks()
})

watch(statusFilter, () => {
  if (currentPage.value !== 1) {
    currentPage.value = 1
    return
  }
  updateQueryParams()
  void loadTasks()
})

watch(searchQuery, () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    if (currentPage.value !== 1) {
      currentPage.value = 1
      return
    }
    updateQueryParams()
    void loadTasks()
  }, 300)
})

function updateQueryParams() {
  queryParams.value = {
    page: currentPage.value - 1,
    size: pageSize.value,
    search: searchQuery.value.trim() || undefined,
    status: statusFilter.value || undefined,
    accountId: user.value?.accountId ? Number(user.value.accountId) : undefined
  }
}

async function loadTasks() {
  isLoading.value = true
  try {
    const response = await taskApi.fetchTasksForWorker(queryParams.value)
    const data = response.data as any

    if (data?.content) {
      tasks.value = data.content.map(withPlaceNames)
      totalItems.value = data.totalElements || 0
      totalPages.value = data.totalPages || 1
    } else {
      tasks.value = Array.isArray(data) ? data.map(withPlaceNames) : []
      totalPages.value = 1
    }
    if (selectedTask.value?.id) {
      const updated = tasks.value.find((item) => item.id === selectedTask.value?.id)
      if (updated) selectedTask.value = updated
    }
  } catch (error) {
    console.error('Error loading tasks:', error)
    $q.notify({ type: 'negative', message: t('taskList.notify.loadFailed') })
    tasks.value = []
  } finally {
    isLoading.value = false
  }
}

async function loadUserTaskRequests() {
  if (!user.value?.accountId) return
  try {
    const response = await taskApi.getUserTaskRequests(Number(user.value.accountId))
    const data = response.data as any
    userRequests.value = Array.isArray(data) ? data : (data?.content ?? [])
  } catch (error) {
    console.error('Error loading user task requests:', error)
  }
}

function showTaskDetails(task: Task) {
  selectedTask.value = task
  showTaskDialog.value = true
}

function confirmJoinRequest(task: Task) {
  const conflicts = conflictsForTask(task)
  if (conflicts.length > 0) {
    $q.dialog({
      title: t('taskList.conflictConfirmTitle'),
      message: t('taskList.conflictConfirmMessage', { title: conflicts[0].title || '' }),
      cancel: true,
      persistent: true,
      ok: { color: 'primary', label: t('task.dialog.apply') },
    }).onOk(() => {
      void submitJoinRequest(task)
    })
    return
  }
  selectedTask.value = task
  showTaskDialog.value = true
}

async function submitJoinRequest(task: Task) {
  if (!task || !task.id || !user.value?.accountId) return

  isSubmitting.value = true
  try {
    const requestData: Partial<TaskEmployee> = {
      taskId: task.id,
      accountId: Number(user.value.accountId),
      status: RequestStatus.PENDING
    }

    await taskApi.createTaskEmployeeRequest(requestData)
    $q.notify({ type: 'positive', message: t('taskList.notify.joinSuccess') })
    showTaskDialog.value = false
    await refreshAll()
  } catch (error: any) {
    console.error('Error submitting join request:', error)
    $q.notify({
      type: 'negative',
      message: error?.response?.data?.message || t('taskList.notify.joinFailed')
    })
  } finally {
    isSubmitting.value = false
  }
}

function canRequestToJoin(task: Task | null): boolean {
  if (!task || !task.id || !user.value?.accountId) return false
  if (task.status === TaskStatus.COMPLETED || task.status === TaskStatus.CANCELLED || task.status === TaskStatus.CLOSED) return false

  const filled = task.currentWorkerCount ?? task.taskEmployees?.length ?? 0
  if (filled >= task.workerCount) return false

  return !getTaskRequestStatus(task.id)
}

function getTaskRequestStatus(taskId: number | undefined): string | null {
  if (!taskId) return null
  const request = userRequests.value.find(req => Number(req.taskId) === Number(taskId))
  return request ? request.status : null
}

async function cancelPendingRequest(taskId: number | undefined) {
  if (!taskId) return
  const request = userRequests.value.find(
    req => Number(req.taskId) === Number(taskId) && req.status === RequestStatus.PENDING
  )
  if (!request?.id) return
  try {
    await taskApi.cancelJoinRequest(request.id)
    $q.notify({ type: 'positive', message: t('taskList.notify.cancelRequestSuccess') })
    showTaskDialog.value = false
    await refreshAll()
  } catch (error: any) {
    $q.notify({
      type: 'negative',
      message: error.response?.data?.message || t('taskList.notify.cancelRequestFailed')
    })
  }
}

function handleDialogCancelRequest(task: Task) {
  void cancelPendingRequest(task.id)
}

function formatDateRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  const startDate = date.formatDate(start, 'YYYY.MM.DD')
  const endDate = date.formatDate(end, 'YYYY.MM.DD')
  return startDate === endDate ? startDate : `${startDate} - ${endDate}`
}

function formatTimeRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  return `${date.formatDate(start, 'HH:mm')} - ${date.formatDate(end, 'HH:mm')}`
}

const filteredTasksForView = computed(() => {
  if (requestFilter.value === 'mine') {
    return tasks.value.filter(task => getTaskRequestStatus(task.id))
  }
  return tasks.value
})

const submitCancel = async (task: Task) => {
  if (!task || !task.id) return

  isSubmitting.value = true
  try {
    const updatedTask = { ...task, status: TaskStatus.CANCELLED }
    await taskApi.updateTask(updatedTask)
    showTaskDialog.value = false
    await refreshAll()
    $q.notify({ type: 'positive', message: t('taskList.notify.cancelSuccess') })
  } catch (error: any) {
    console.error('Failed to cancel task:', error)
    $q.notify({
      type: 'negative',
      message: error?.response?.data?.message || t('taskList.notify.cancelFailed')
    })
  } finally {
    isSubmitting.value = false
  }
}

function getMyTaskEmployee(task: Task): TaskEmployee | null {
  if (!task?.id || !user.value?.accountId) return null
  const fromRequest = userRequests.value.find(req => Number(req.taskId) === Number(task.id))
  if (fromRequest) return fromRequest
  if (!task.taskEmployees) return null
  return task.taskEmployees.find(te => Number(te.accountId) === Number(user.value.accountId)) || null
}

function canCheckIn(task: Task): boolean {
  if (task.status === TaskStatus.CANCELLED) return false
  const myTaskEmployee = getMyTaskEmployee(task)
  return Boolean(myTaskEmployee && myTaskEmployee.status === RequestStatus.APPROVED && !myTaskEmployee.joinedAt)
}

function canCheckOut(task: Task): boolean {
  const myTaskEmployee = getMyTaskEmployee(task)
  return Boolean(
    myTaskEmployee
    && myTaskEmployee.status === RequestStatus.APPROVED
    && myTaskEmployee.joinedAt
    && !myTaskEmployee.leftAt
  )
}

function hasCompletedAttendance(task: Task): boolean {
  const myTaskEmployee = getMyTaskEmployee(task)
  return Boolean(myTaskEmployee?.joinedAt && myTaskEmployee?.leftAt)
}

function patchLocalAttendance(taskEmployeeId: number, patch: Partial<TaskEmployee>) {
  userRequests.value = userRequests.value.map((req) =>
    Number(req.id) === Number(taskEmployeeId) ? { ...req, ...patch } : req
  )
  tasks.value = tasks.value.map((task) => {
    if (!task.taskEmployees) return task
    return {
      ...task,
      taskEmployees: task.taskEmployees.map((te) =>
        Number(te.id) === Number(taskEmployeeId) ? { ...te, ...patch } : te
      ),
    }
  })
}

async function handleCheckIn(task: Task) {
  const myTaskEmployee = getMyTaskEmployee(task)
  if (!myTaskEmployee || !myTaskEmployee.id || attendanceBusyId.value !== null) return

  attendanceBusyId.value = myTaskEmployee.id
  isSubmitting.value = true
  try {
    const res = await taskApi.checkIn(myTaskEmployee.id)
    const joinedAt = (res?.data as any)?.joinedAt || new Date().toISOString()
    patchLocalAttendance(myTaskEmployee.id, { joinedAt })
    $q.notify({ type: 'positive', message: t('taskList.notify.checkInSuccess') })
    await refreshAll()
  } catch (error: any) {
    console.error('Check-in failed:', error)
    $q.notify({
      type: 'negative',
      message: error.response?.data?.message || t('taskList.notify.checkInFailed')
    })
  } finally {
    attendanceBusyId.value = null
    isSubmitting.value = false
  }
}

async function handleCheckOut(task: Task) {
  const myTaskEmployee = getMyTaskEmployee(task)
  if (!myTaskEmployee || !myTaskEmployee.id || attendanceBusyId.value !== null) return

  attendanceBusyId.value = myTaskEmployee.id
  isSubmitting.value = true
  try {
    const res = await taskApi.checkOut(myTaskEmployee.id)
    const leftAt = (res?.data as any)?.leftAt || new Date().toISOString()
    patchLocalAttendance(myTaskEmployee.id, { leftAt })
    $q.notify({ type: 'positive', message: t('taskList.notify.checkOutSuccess') })
    await refreshAll()
  } catch (error: any) {
    console.error('Check-out failed:', error)
    $q.notify({
      type: 'negative',
      message: error.response?.data?.message || t('taskList.notify.checkOutFailed')
    })
  } finally {
    attendanceBusyId.value = null
    isSubmitting.value = false
  }
}

function formatDateTime(dateTime?: string): string {
  if (!dateTime) return '-'
  return date.formatDate(dateTime, 'HH:mm')
}
</script>
