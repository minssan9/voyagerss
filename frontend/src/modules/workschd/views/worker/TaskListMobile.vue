<template>
  <WorkschdPage :title="t('taskList.pageTitle')" :subtitle="t('taskList.pageSubtitle')">
    <template #actions>
      <q-btn
        v-if="canManageTasks"
        class="workschd-btn"
        unelevated
        no-caps
        :label="t('taskList.adminManage')"
        :to="{ name: 'TaskManage' }"
      />
    </template>
    <template #toolbar>
      <q-btn-toggle
        v-model="viewMode"
        :options="viewModeOptions"
        color="primary"
        dense
        unelevated
        no-caps
      />
      <q-btn-toggle
        v-model="requestFilter"
        :options="requestFilterOptions"
        color="secondary"
        dense
        unelevated
        no-caps
      />
      <q-input v-model="searchQuery" outlined dense :placeholder="t('taskList.searchPlaceholder')">
        <template #append>
          <q-icon name="search" size="16px" />
        </template>
      </q-input>
      <q-chip
        clickable
        class="worker-filter-chip"
        :class="{ 'worker-filter-chip--active': statusFilter === '' }"
        dense
        @click="statusFilter = ''"
      >
        {{ t('taskList.all') }}
      </q-chip>
      <q-chip
        v-for="status in statusOptions"
        :key="status.value"
        clickable
        class="worker-filter-chip"
        :class="{ 'worker-filter-chip--active': statusFilter === status.value }"
        dense
        @click="statusFilter = status.value"
      >
        {{ status.label }}
      </q-chip>
    </template>

    <WorkAlertSetup v-if="viewMode === 'list'" class="q-mb-md" />

    <div v-if="viewMode === 'calendar'" class="q-mb-md workschd-task-calendar">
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
          <q-chip
            v-for="task in tasksOnDay(calendarTasks, day.date)"
            :key="task.id"
            color="primary"
            text-color="white"
            class="workschd-task-calendar__chip q-mt-xs"
            clickable
            @click="showTaskDetails(task)"
          >
            {{ task.title }}
          </q-chip>
        </q-card>
      </div>
    </div>

    <div v-else>
      <div class="q-mb-md">
        <q-list class="worker-task-list" separator>
          <q-item 
            v-for="task in filteredTasksForView" 
            :key="task.id" 
            clickable 
            v-ripple
            @click="showTaskDetails(task)"
            class="worker-task-list__item"
          >
            <q-item-section>
              <q-item-label class="text-subtitle1 text-weight-medium">{{ task.title }}</q-item-label>
              <q-item-label caption lines="2" class="worker-task-list__caption">{{ task.description }}</q-item-label>
              <div class="row items-center worker-task-list__meta">
                <q-icon name="event" size="xs" class="q-mr-xs" />
                <span>{{ formatDateRange(task.startDateTime, task.endDateTime) }}</span>
              </div>
              <div class="row items-center worker-task-list__meta">
                <q-icon name="schedule" size="xs" class="q-mr-xs" />
                <span>{{ formatTimeRange(task.startDateTime, task.endDateTime) }}</span>
              </div>
              <div class="row items-center worker-task-list__meta">
                <q-icon name="store" size="xs" class="q-mr-xs" />
                <span>{{ task.shopName || 'N/A' }}</span>
              </div>
              <div class="row items-center worker-task-list__meta">
                <q-icon name="group" size="xs" class="q-mr-xs" />
                <span>{{ t('taskList.teamLabel', { name: task.teamName || 'N/A' }) }}</span>
              </div>
              <div class="row items-center worker-task-list__meta">
                <q-icon name="group" size="xs" class="q-mr-xs" />
                <span>{{ t('taskList.workerCount', { current: task.currentWorkerCount ?? task.taskEmployees?.length ?? 0, total: task.workerCount }) }}</span>
              </div>
            </q-item-section>
            <q-item-section side>
              <q-chip
                :color="getTaskStatusColor(task.status)"
                text-color="white"
                dense
              >
                {{ getTaskStatusLabel(task.status) }}
              </q-chip>
              <!-- Attendance buttons for approved tasks -->
              <div v-if="canCheckIn(task)" class="q-mt-sm">
                <q-btn
                  color="positive"
                  :label="t('taskList.checkIn')"
                  icon="login"
                  unelevated
                  @click.stop="handleCheckIn(task)"
                />
              </div>
              <div v-else-if="canCheckOut(task)" class="q-mt-sm">
                <q-btn
                  color="negative"
                  :label="t('taskList.checkOut')"
                  icon="logout"
                  unelevated
                  @click.stop="handleCheckOut(task)"
                />
                <div class="workschd-page__meta q-mt-sm">
                  {{ t('taskList.checkedInAt', { time: formatDateTime(getMyTaskEmployee(task)?.joinedAt) }) }}
                </div>
              </div>
              <!-- Join request button -->
              <q-btn
                v-else-if="canRequestToJoin(task)"
                class="worker-join-btn q-mt-sm"
                :label="t('taskList.joinRequest')"
                unelevated
                no-caps
                @click.stop="confirmJoinRequest(task)"
              />
              <!-- Status chip for existing requests -->
              <q-chip
                v-else-if="getTaskRequestStatus(task.id)"
                :color="getRequestStatusColor(getTaskRequestStatus(task.id))"
                text-color="white"
                dense
                class="q-mt-sm"
              >
                {{ getRequestStatusLabel(getTaskRequestStatus(task.id)) }}
              </q-chip>
              <q-btn
                v-if="getTaskRequestStatus(task.id) === RequestStatus.PENDING"
                flat
                dense
                no-caps
                class="q-mt-sm"
                :label="t('taskList.cancelRequest')"
                @click.stop="cancelPendingRequest(task.id)"
              />
            </q-item-section>
          </q-item>
        </q-list>
      </div>

      <!-- Pagination controls -->
      <div class="row justify-center q-mt-md">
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

    <!-- Consolidated Task Dialog -->
    <TaskDialog
      v-model="showTaskDialog"
      :task="selectedTask"
      :is-submitting="isSubmitting"
      @join-request="submitJoinRequest"
      @cancel="submitCancel"
    />
  </WorkschdPage>
</template>

<script setup lang="ts">
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useQuasar, date } from 'quasar'
import { storeToRefs } from 'pinia'
import { useUserStore } from '@/stores/common/store_user'
import taskApi from '@/modules/workschd/api/api-task'
import { JoinRequest } from '@/types/workschd/task'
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
  daysOfCurrentWeek,
  endOfLocalDay,
  startOfLocalDay,
  tasksOnDay,
} from '@/modules/workschd/utils/task-calendar'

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

// Dialog state
const showTaskDialog = ref(false)
const selectedTask = ref<Task | null>(null)
const isSubmitting = ref(false)

// Status options for filtering
const statusOptions = computed(() => [
  { label: getTaskStatusLabel(TaskStatus.OPEN), value: TaskStatus.OPEN },
  { label: getTaskStatusLabel(TaskStatus.CLOSED), value: TaskStatus.CLOSED },
  { label: getTaskStatusLabel(TaskStatus.COMPLETED), value: TaskStatus.COMPLETED },
  { label: getTaskStatusLabel(TaskStatus.CANCELLED), value: TaskStatus.CANCELLED },
])

const viewMode = ref<'list' | 'calendar'>('list')
const requestFilter = ref<'all' | 'mine'>('all')
const viewModeOptions = computed(() => [
  { label: t('taskList.viewList'), value: 'list' },
  { label: t('taskList.viewCalendar'), value: 'calendar' },
])
const requestFilterOptions = computed(() => [
  { label: t('taskList.filterAllTasks'), value: 'all' },
  { label: t('taskList.filterMyRequests'), value: 'mine' },
])

// Load tasks and user's task requests
const calendarTasks = ref<Task[]>([])
const calendarDayModels = computed(() => daysOfCurrentWeek())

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

function formatCalendarDayLabel(d: Date) {
  return `${date.formatDate(d, 'MM.DD')} (${d.toLocaleDateString(locale.value, { weekday: 'short' })})`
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

onMounted(async () => {
  updateQueryParams()
  await Promise.all([loadTasks(), loadCalendarTasks()])
  if (user.value?.accountId) {
    await loadUserTaskRequests()
  }
  await openTaskFromQuery()
})

watch(() => route.query.taskId, () => {
  openTaskFromQuery()
})

watch(viewMode, (mode) => {
  if (mode === 'calendar') loadCalendarTasks()
})

// Watch for filter/search changes to update tasks
watch([currentPage, searchQuery, statusFilter], async () => {
  updateQueryParams()
  await loadTasks()
})

// Update query parameters based on current filters and pagination
function updateQueryParams() {
  queryParams.value = {
    page: currentPage.value - 1,
    size: pageSize.value,
    search: searchQuery.value || undefined,
    status: statusFilter.value || undefined,
    accountId: user.value?.accountId ? Number(user.value.accountId) : undefined
  }
}

async function loadTasks() {
  isLoading.value = true
  try {
    const response = await taskApi.fetchTasksForWorker(queryParams.value)
    
    // Use type assertion for response.data
    const data = response.data as any
    
    if (data?.content) {
      tasks.value = data.content.map(withPlaceNames)
      totalItems.value = data.totalElements || 0
      totalPages.value = data.totalPages || 1
    } else {
      // Direct array response
      tasks.value = Array.isArray(data) ? data.map(withPlaceNames) : []
      totalPages.value = 1
    }
  } catch (error) {
    console.error('Error loading tasks:', error)
    $q.notify({ type: 'negative', message: t('taskList.notify.loadFailed') })
    tasks.value = []
  } finally {
    isLoading.value = false
  }
}

// Load user's task requests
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

// Show task details
function showTaskDetails(task: Task) {
  selectedTask.value = task
  showTaskDialog.value = true
}

// Confirm join request
function confirmJoinRequest(task: Task) {
  selectedTask.value = task
  showTaskDialog.value = true
}

// Submit join request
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
    
    // Reload user's task requests to update UI
    if (user.value?.accountId) {
      await loadUserTaskRequests()
    }
  } catch (error) {
    console.error('Error submitting join request:', error)
    $q.notify({ type: 'negative', message: t('taskList.notify.joinFailed') })
  } finally {
    isSubmitting.value = false
  }
}

// Check if user can request to join a task
function canRequestToJoin(task: Task | null): boolean {
  if (!task || !task.id || !user.value?.accountId) return false

  // User can't request if task is not scheduled or in progress
  if (task.status === TaskStatus.COMPLETED || task.status === TaskStatus.CANCELLED || task.status === 'CLOSED') return false

  const filled = task.currentWorkerCount ?? task.taskEmployees?.length ?? 0
  if (filled >= task.workerCount) return false

  // User can't request if already has a request for this task
  return !getTaskRequestStatus(task.id)
}

// Get request status for a task if it exists
function getTaskRequestStatus(taskId: number | undefined): string | null {
  if (!taskId) return null
  const request = userRequests.value.find(req => req.taskId === taskId)
  return request ? request.status : null
}

async function cancelPendingRequest(taskId: number | undefined) {
  if (!taskId) return
  const request = userRequests.value.find(req => req.taskId === taskId && req.status === RequestStatus.PENDING)
  if (!request?.id) return
  try {
    await taskApi.cancelJoinRequest(request.id)
    $q.notify({ type: 'positive', message: t('taskList.notify.cancelRequestSuccess') })
    await loadUserTaskRequests()
  } catch (error: any) {
    $q.notify({
      type: 'negative',
      message: error.response?.data?.message || t('taskList.notify.cancelRequestFailed')
    })
  }
}

// Helper function to format date range
function formatDateRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  
  const startDate = date.formatDate(start, 'YYYY.MM.DD')
  const endDate = date.formatDate(end, 'YYYY.MM.DD')
  
  if (startDate === endDate) {
    return startDate
  }
  return `${startDate} - ${endDate}`
}

// Helper function to format time range
function formatTimeRange(start?: string, end?: string): string {
  if (!start || !end) return '-'
  
  const startTime = date.formatDate(start, 'HH:mm')
  const endTime = date.formatDate(end, 'HH:mm')
  
  return `${startTime} - ${endTime}`
}

// Filtered tasks for current view
const filteredTasksForView = computed(() => {
  if (requestFilter.value === 'mine') {
    // Show only tasks the user has requested
    return tasks.value.filter(task => getTaskRequestStatus(task.id))
  }
  return tasks.value
})

// Handle task cancellation
const submitCancel = async (task: Task) => {
  if (!task || !task.id) return

  isSubmitting.value = true
  try {
    // Update task status to cancelled
    const updatedTask = { ...task, status: TaskStatus.CANCELLED }
    await taskApi.updateTask(updatedTask)
    showTaskDialog.value = false
    await loadTasks()
    $q.notify({ type: 'positive', message: t('taskList.notify.cancelSuccess') })
  } catch (error) {
    console.error('Failed to cancel task:', error)
    $q.notify({ type: 'negative', message: t('taskList.notify.cancelFailed') })
  } finally {
    isSubmitting.value = false
  }
}

// Get current user's task employee record for a task
function getMyTaskEmployee(task: Task): TaskEmployee | null {
  if (!task?.id || !user.value?.accountId) return null
  const fromRequest = userRequests.value.find(req => req.taskId === task.id)
  if (fromRequest) return fromRequest
  if (!task.taskEmployees) return null
  return task.taskEmployees.find(te => te.accountId === Number(user.value.accountId)) || null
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

// Handle check in
async function handleCheckIn(task: Task) {
  const myTaskEmployee = getMyTaskEmployee(task)
  if (!myTaskEmployee || !myTaskEmployee.id) return

  try {
    await taskApi.checkIn(myTaskEmployee.id)
    $q.notify({ type: 'positive', message: t('taskList.notify.checkInSuccess') })
    await loadTasks()
    await loadUserTaskRequests()
  } catch (error: any) {
    console.error('Check-in failed:', error)
    $q.notify({
      type: 'negative',
      message: error.response?.data?.message || t('taskList.notify.checkInFailed')
    })
  }
}

// Handle check out
async function handleCheckOut(task: Task) {
  const myTaskEmployee = getMyTaskEmployee(task)
  if (!myTaskEmployee || !myTaskEmployee.id) return

  try {
    await taskApi.checkOut(myTaskEmployee.id)
    $q.notify({ type: 'positive', message: t('taskList.notify.checkOutSuccess') })
    await loadTasks()
    await loadUserTaskRequests()
  } catch (error: any) {
    console.error('Check-out failed:', error)
    $q.notify({
      type: 'negative',
      message: error.response?.data?.message || t('taskList.notify.checkOutFailed')
    })
  }
}

// Format date time for display
function formatDateTime(dateTime?: string): string {
  if (!dateTime) return '-'
  return date.formatDate(dateTime, 'HH:mm')
}
</script>
