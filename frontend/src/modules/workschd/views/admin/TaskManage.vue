<template>
  <WorkschdPage :title="t('task.manage.pageTitle')" :subtitle="t('task.manage.pageSubtitle')">
    <template #actions>
      <q-btn class="workschd-btn" unelevated no-caps dense :label="t('task.manage.registerTask')" @click="openAddTaskDialog" />
    </template>
    <template #toolbar>
      <q-btn-toggle
        v-model="calendarView"
        :options="calendarViewOptions"
        color="primary"
        dense
        unelevated
        no-caps
      />
      <q-btn color="secondary" :label="t('task.manage.autoAssign')" flat dense no-caps @click="autoSchedule" />
      <q-btn color="secondary" :label="t('task.manage.shiftTemplates')" flat dense no-caps @click="showTemplateDialog = true" />
    </template>

    <div class="lp-card q-mb-md">
      <GridDefault
        class="workschd-grid"
        light
        :rowData="rowData"
        :columnDefs="columnDefs"
        :gridOptions="gridOptions"
        @grid-ready="loadGridData"
        @row-clicked="handleRowClicked"
      />
    </div>

    <!-- Task Dialog - Combined functionality for all dialog types -->
    <TaskDialog
      v-model="showTaskDialog"
      :task="selectedTask"
      :shops="shops"
      :requests="selectedTaskRequests"
      :teamMembers="teamMembers"
      :isSubmitting="isSubmitting"
      @submit="handleTaskUpdate"
      @add="handleTaskSubmit"
      @join-request="confirmJoinRequest"
      @cancel="confirmCancel"
      @approve="handleApproveRequest"
      @reject="handleRejectRequest"
      @complete="handleCompleteTask"
      @assign="handleAssignEmployee"
    />

    <!-- Calendar View Section -->
    <div class="lp-card q-mb-md">
      <q-banner v-if="hasConflict" class="bg-red-2 text-red-10 q-mb-md">
        <q-icon name="warning" color="red" class="q-mr-sm" />
        {{ t('task.manage.conflictDetected') }}
      </q-banner>
      <div class="calendar-container q-mb-md">
        <!-- Stub: Calendar grid, replace with real calendar later -->
        <div class="row q-col-gutter-sm">
          <div v-for="day in calendarDays" :key="day" class="col">
            <q-card flat bordered class="q-pa-sm bg-grey-1">
              <div class="text-caption text-grey-7">{{ day }}</div>
              <div v-for="task in getTasksForDay(day)" :key="task.id" class="q-mt-xs">
                <q-chip
                  color="primary"
                  text-color="white"
                  class="q-mb-xs drag-task"
                  draggable
                  @dragstart="onDragStart(task, day)"
                  @drop.prevent="onDrop(task, day)"
                >
                  {{ task.title }}
                </q-chip>
              </div>
            </q-card>
          </div>
        </div>
      </div>
    </div>

    <!-- Shift Template Dialog (stub) -->
    <q-dialog v-model="showTemplateDialog">
      <q-card class="dialog-card small">
        <q-card-section>
          <div class="text-h6">{{ t('task.manage.shiftTemplateTitle') }}</div>
          <q-list>
            <q-item v-for="template in shiftTemplates" :key="template.id" clickable @click="applyTemplate(template)">
              <q-item-section>{{ template.name }}</q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps :label="t('common.close')" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </WorkschdPage>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import GridDefault from '@/components/grid/GridDefault.vue'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import TaskEmployeeGrid from '@/modules/workschd/components/grid/TaskEmployeeGrid.vue'
import TaskDialog from '@/modules/workschd/components/dialog/TaskDialog.vue'

import { useUserStore } from '@/stores/common/store_user'
import { useTeamStore } from '@/modules/workschd/store/store_team'

import apiTask from '@/modules/workschd/api/api-task'
import apiTeam from '@/modules/workschd/api/api-team'

import { Shop } from '@/types/workschd/shop'
import { Task, TaskEmployee, JoinRequest, createDefaultTask } from '@/types/workschd/task'
import { TaskStatus, RequestStatus } from '@/types/workschd/status'

const $q = useQuasar()
const { t } = useI18n()
const userStore = useUserStore()
const teamStore = useTeamStore()

const tasks = ref<Task[]>([])
const newTask = ref<Task>(createDefaultTask(userStore.user.teamId))

const handleReset = () => {
  newTask.value = createDefaultTask(userStore.user.teamId)
}

// Get shops from the teamStore instead of shopStore
const shops = computed(() => teamStore.shops)

const rowData = ref([])
const columnDefs = computed(() => [
  { 
    field: 'id', 
    headerName: t('task.manage.grid.task'),
    cellRenderer: (params) => {
      return `<div class="clickable-cell">${params.value}</div>`;
    },
    onCellClicked: (params) => {
      handleRowClicked(params);
    }
  },
  { field: 'shopName', headerName: t('task.manage.grid.shop') }, 
  { field: 'teamName', headerName: t('task.manage.grid.team') },
  { field: 'title', headerName: t('task.manage.grid.title') },
  { field: 'description', headerName: t('task.manage.grid.description') },
  { field: 'workerCount', headerName: t('task.manage.grid.workerCount') },
  { field: 'startDateTime', headerName: t('task.manage.grid.start') },
  { field: 'endDateTime', headerName: t('task.manage.grid.end') },
  { field: 'status', headerName: t('task.manage.grid.status') },
  { field: 'active', headerName: t('task.manage.grid.active') }
])

const showAddDialog = ref(false)
const showTaskDialog = ref(false)
const showAddEmployeeDialog = ref(false)
const approvalDialogVisible = ref(false)
const selectedTaskRequests = ref<JoinRequest[]>([])
const selectedTask = ref<Task | null>(null)
const teamMembers = ref<Array<{ accountId: number; username?: string }>>([])
const selectedEmployee = ref<TaskEmployee | null>(null)
const activeTab = ref('details')
const isSubmitting = ref(false)

// Grid options without row click handler
const gridOptions = ref({
  rowStyle: { cursor: 'pointer' }
})

async function handleRowClicked(params: any) {
  selectedTask.value = params.data;
  showTaskDialog.value = true;
  await Promise.all([loadPendingRequests(params.data?.id), loadTeamMembers(params.data?.teamId)]);
}

async function loadTeamMembers(teamId?: number | null) {
  teamMembers.value = [];
  const id = teamId || userStore.user?.teamId;
  if (!id) return;
  try {
    const response = await apiTeam.getTeamMembers(id, { page: 0, size: 100 });
    const payload = response.data as any;
    const rows = Array.isArray(payload) ? payload : (payload?.content ?? []);
    teamMembers.value = rows.map((row: any) => ({
      accountId: row.accountId,
      username: row.username || row.account?.username,
    })).filter((row: { accountId?: number }) => row.accountId);
  } catch {
    teamMembers.value = [];
  }
}

async function loadPendingRequests(taskId?: number) {
  selectedTaskRequests.value = [];
  if (!taskId) return;
  try {
    const response = await apiTask.getTaskEmployees(taskId);
    const payload = response.data as any;
    const employees = Array.isArray(payload) ? payload : (payload?.content ?? []);
    selectedTaskRequests.value = employees
      .filter((employee: any) => employee.status === RequestStatus.PENDING)
      .map((employee: any) => ({
        id: employee.id,
        taskId: employee.taskId,
        accountId: employee.accountId,
        workerName: employee.account?.username || employee.accountName || String(employee.accountId),
        requestDate: employee.appliedAt || employee.requestDate || '',
        status: employee.status,
      }));
  } catch {
    selectedTaskRequests.value = [];
  }
}

const onSubmit = async () => {
  try {
    await apiTask.createTask(newTask.value)
    await loadGridData()
    handleReset()
    showAddDialog.value = false
    
    $q.notify({type: 'positive', message: t('task.manage.notify.registerSuccess')})
  } catch (error) {
    $q.notify({type: 'negative', message: t('task.manage.notify.registerFailed')})
  }
}

const handleApproveRequest = async (request: JoinRequest) => {
  try {
    // Convert JoinRequest to TaskEmployee if needed by the API
    const taskEmployee: TaskEmployee = {
      id: request.id,
      taskId: request.taskId,
      accountId: request.accountId,
      status: request.status,
      // Required by TaskEmployee interface but not used in approval
      content: '',
      description: '',
      size: 0
    };
    
    await apiTask.approveJoinRequest(taskEmployee)
    
    $q.notify({type: 'positive', message: t('task.manage.notify.approveSuccess')})
    
    selectedTaskRequests.value = selectedTaskRequests.value.filter(r => r.id !== request.id)
    
    if (selectedTaskRequests.value.length === 0) {
      approvalDialogVisible.value = false
    }
  } catch (error) {
    $q.notify({type: 'negative', message: t('task.manage.notify.approveFailed')})
  }
}

const handleRejectRequest = async (request: JoinRequest) => {
  try {
    await apiTask.rejectJoinRequest({ id: request.id, taskId: request.taskId, accountId: request.accountId, status: request.status, size: 0 })
    $q.notify({ type: 'positive', message: t('task.manage.notify.rejectSuccess') })
    selectedTaskRequests.value = selectedTaskRequests.value.filter(r => r.id !== request.id)
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.rejectFailed') })
  }
}

const handleAssignEmployee = async (accountId: number) => {
  if (!selectedTask.value?.id) return
  try {
    await apiTask.assignEmployee(selectedTask.value.id, accountId)
    await loadGridData()
    $q.notify({ type: 'positive', message: t('task.manage.notify.assignSuccess') })
  } catch {
    $q.notify({ type: 'negative', message: t('task.manage.notify.assignFailed') })
  }
}

const handleCompleteTask = async (task: Task) => {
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

const loadGridData = async () => {
  try {
    // Fallback: if response.data is not an array, use empty array
    const response = await apiTask.fetchTasks()
    const payload = response.data as { content?: unknown[] } | unknown[]
    rowData.value = Array.isArray(payload) ? payload : (payload.content ?? [])
  } catch (error) {
    $q.notify({type: 'negative', message: t('task.manage.notify.fetchFailed')})
  }
}

const formatDateTime = (dateTimeString: string) => {
  if (!dateTimeString) return 'N/A';
  const date = new Date(dateTimeString);
  return date.toLocaleString();
};

const handleTaskSubmit = async (newTaskData: Task) => {
  try {
    isSubmitting.value = true
    await apiTask.createTask(newTaskData)
    await loadGridData()
    showTaskDialog.value = false
    
    $q.notify({type: 'positive', message: t('task.manage.notify.registerSuccess')})
  } catch (error) {
    $q.notify({type: 'negative', message: t('task.manage.notify.registerFailed')})
  } finally {
    isSubmitting.value = false
  }
}

const handleTaskUpdate = async (updatedTask: Task) => {
  try {
    await apiTask.updateTask(updatedTask)
    await loadGridData()
    showTaskDialog.value = false
    
    // Update the selected task with the updated data
    if (selectedTask.value && selectedTask.value.id === updatedTask.id) {
      selectedTask.value = updatedTask
    }
    
    $q.notify({type: 'positive', message: t('task.manage.notify.updateSuccess')})
  } catch (error) {
    $q.notify({type: 'negative', message: t('task.manage.notify.updateFailed')})
  }
}

// Function to handle join requests from TaskDialog
const confirmJoinRequest = async (task: Task) => {
  if (!task || !userStore.user?.accountId) return;
  
  try {
    const requestData: Partial<TaskEmployee> = {
      taskId: task.id!,
      accountId: Number(userStore.user.accountId),
      status: RequestStatus.PENDING
    };
    
    await apiTask.createTaskEmployeeRequest(requestData);
    $q.notify({type: 'positive', message: t('task.manage.notify.joinSuccess')});
  } catch (error) {
    $q.notify({type: 'negative', message: t('task.manage.notify.joinFailed')});
  }
}

// Function to handle task cancellation from TaskDialog
const confirmCancel = async (task: Task) => {
  if (!task || !task.id) return;
  
  try {
    // First change task status to cancelled
    const updatedTask = { ...task, status: TaskStatus.CANCELLED };
    await apiTask.updateTask(updatedTask);
    
    // Refresh task list and update selected task
    await loadGridData();
    if (selectedTask.value && selectedTask.value.id === task.id) {
      selectedTask.value = updatedTask;
    }
    
    $q.notify({type: 'positive', message: t('task.manage.notify.cancelSuccess')});
  } catch (error) {
    $q.notify({type: 'negative', message: t('task.manage.notify.cancelFailed')});
  }
}

const fetchTasks = async () => {
  try {
    const response = await apiTask.fetchTasks()
    const payload = response.data as { content?: unknown[] } | unknown[]
    tasks.value = Array.isArray(payload) ? payload : (payload.content ?? [])
  } catch (error) {
    $q.notify({type: 'negative', message: t('task.manage.notify.fetchFailed')})
  }
}

const calendarViewOptions = computed(() => [
  { label: t('task.manage.calendarWeek'), value: 'week' },
  { label: t('task.manage.calendarMonth'), value: 'month' }
])
const calendarView = ref<'week' | 'month'>('week')
const showTemplateDialog = ref(false)
const hasConflict = ref(false)
const shiftTemplates = ref([
  { id: 1, name: 'Morning Shift (8am-12pm)' },
  { id: 2, name: 'Afternoon Shift (1pm-5pm)' },
  { id: 3, name: 'Full Day (8am-5pm)' }
])
const calendarDays = computed(() => calendarView.value === 'week'
  ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  : Array.from({ length: 30 }, (_, i) => `Day ${i + 1}`)
)
function getTasksForDay(day: string) {
  // Stub: filter tasks by day (replace with real logic)
  return tasks.value.filter((_, idx) => idx % 7 === calendarDays.value.indexOf(day))
}
function onDragStart(task: any, day: string) {
  // Stub: handle drag start
}
function onDrop(task: any, day: string) {
  // Stub: handle drop, set hasConflict if needed
  hasConflict.value = Math.random() > 0.7 // Randomly simulate conflict
}
function autoSchedule() {
  // Stub: auto-scheduling logic
  $q.notify({ type: 'info', message: t('task.manage.notify.autoScheduleStub') })
}
function applyTemplate(template: any) {
  // Stub: apply shift template
  $q.notify({ type: 'info', message: t('task.manage.notify.templateApplied', { name: template.name }) })
  showTemplateDialog.value = false
}

// Replace loadShops with using the team store's loadShops
const loadTeamShops = async () => {
  try {
    await teamStore.loadShops()
    if (teamStore.error) {
      $q.notify({type: 'negative', message: teamStore.error})
    }
  } catch (error) {
    console.error('Error loading shops:', error)
  }
}

// Open add task dialog via the combined TaskDialog
const openAddTaskDialog = () => {
  // Create a new empty task with default values
  selectedTask.value = {
    title: '',
    description: '',
    workerCount: 1,
    startDateTime: new Date().toISOString().split('.')[0],
    endDateTime: new Date(Date.now() + 3600000).toISOString().split('.')[0], // 1 hour later
    status: TaskStatus.SCHEDULED,
    teamId: userStore.user?.teamId || 0,
    shopId: null,
    active: true,
    taskEmployees: []
  }
  
  // Open the dialog in add mode
  showTaskDialog.value = true
}

onMounted(async () => {
  loadGridData() 
  fetchTasks()
  loadTeamShops() // Load shops using the team store
})
</script>


```
