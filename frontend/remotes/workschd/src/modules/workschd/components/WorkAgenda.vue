<template>
  <section class="work-agenda lp-card q-mb-md" :aria-label="t('agenda.title')">
    <div v-if="loading" class="work-agenda__state">
      <q-skeleton type="text" width="45%" height="22px" />
      <q-skeleton type="rect" height="64px" class="q-mt-sm" />
    </div>

    <div v-else-if="error" class="work-agenda__state">
      <p>{{ t('agenda.loadFailed') }}</p>
      <q-btn class="work-agenda__btn" color="primary" unelevated no-caps :label="t('agenda.retry')" @click="load" />
    </div>

    <div v-else-if="isEmpty" class="work-agenda__state">
      <p>{{ t('agenda.empty') }}</p>
    </div>

    <div v-else class="work-agenda__sections">
      <div v-if="pendingRows.length" class="work-agenda__section">
        <h3 class="work-agenda__section-title">{{ t('agenda.pendingTitle') }}</h3>
        <div v-for="row in pendingRows" :key="row.employeeId" class="work-agenda__card">
          <div class="work-agenda__row-main">
            <div>
              <div class="work-agenda__helper">{{ row.helperName }}</div>
              <div class="work-agenda__job">{{ row.taskTitle }}</div>
              <div class="work-agenda__time">{{ row.timeLabel }}</div>
            </div>
          </div>
          <div class="work-agenda__actions">
            <q-btn
              class="work-agenda__btn"
              color="positive"
              unelevated
              no-caps
              :label="t('task.dialog.approve')"
              :loading="busyKey === `approve-${row.employeeId}`"
              :disable="Boolean(busyKey)"
              @click="approve(row)"
            />
            <q-btn
              class="work-agenda__btn"
              color="negative"
              outline
              no-caps
              :label="t('task.dialog.reject')"
              :loading="busyKey === `reject-${row.employeeId}`"
              :disable="Boolean(busyKey)"
              @click="reject(row)"
            />
          </div>
        </div>
      </div>

      <div v-if="todayTasks.length" class="work-agenda__section">
        <h3 class="work-agenda__section-title">{{ t('agenda.todayTitle') }}</h3>
        <div
          v-for="task in todayTasks"
          :key="task.id"
          class="work-agenda__card work-agenda__card--clickable"
          @click="openTask(task)"
        >
          <div class="work-agenda__job">{{ placeLabel(task) }}</div>
          <div class="work-agenda__time">{{ formatTaskRange(task) }}</div>
          <div class="work-agenda__meta">
            {{ t('agenda.staffing', { current: task.currentWorkerCount ?? 0, total: task.workerCount }) }}
          </div>

          <template v-if="task.canManage">
            <div
              v-for="emp in approvedEmployees(task)"
              :key="emp.id"
              class="work-agenda__helper-row"
            >
              <q-chip dense :color="attendanceColor(emp)" text-color="white">
                {{ attendanceLabel(emp) }}
              </q-chip>
              <span>{{ emp.account?.username || emp.accountId }}</span>
              <span v-if="attendanceTime(emp)" class="work-agenda__time">{{ attendanceTime(emp) }}</span>
              <a
                v-if="emp.account?.phone"
                class="work-agenda__phone"
                :href="`tel:${emp.account.phone}`"
                @click.stop
              >{{ emp.account.phone }}</a>
            </div>
            <div class="work-agenda__meta">{{ checkInSummary(task) }}</div>
          </template>

          <div v-if="ownEmployee(task)?.joinedAt" class="work-agenda__meta">
            {{ t('taskList.checkedInAt', { time: formatShortTime(ownEmployee(task)?.joinedAt) }) }}
            <span v-if="ownEmployee(task)?.leftAt">
              · {{ t('taskList.checkedOutAt', { time: formatShortTime(ownEmployee(task)?.leftAt) }) }}
            </span>
          </div>

          <q-btn
            v-if="ownApprovedAction(task)"
            class="work-agenda__btn work-agenda__btn--full workschd-attendance-btn"
            :color="ownApprovedAction(task) === 'out' ? 'negative' : 'positive'"
            :icon="ownApprovedAction(task) === 'out' ? 'logout' : 'login'"
            unelevated
            no-caps
            :label="ownApprovedAction(task) === 'out' ? t('taskList.checkOut') : t('taskList.checkIn')"
            :loading="busyKey === `check-${ownEmployee(task)?.id}`"
            :disable="Boolean(busyKey)"
            @click.stop="toggleCheck(task)"
          />
        </div>
      </div>

      <div v-if="upcomingTasks.length" class="work-agenda__section">
        <h3 class="work-agenda__section-title">{{ t('agenda.upcomingTitle') }}</h3>
        <ul class="work-agenda__upcoming">
          <li v-for="task in upcomingTasks" :key="task.id">
            <button type="button" class="work-agenda__upcoming-btn" @click="openTask(task)">
              <span class="work-agenda__job">{{ task.title }}</span>
              <span class="work-agenda__time">{{ formatTaskRange(task) }} · {{ placeLabel(task) }}</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { date, useQuasar } from 'quasar'
import taskApi, { type AgendaTask, type AgendaTaskEmployee } from '@/modules/workschd/api/api-task'
import { overlapsLocalToday, isLaterThanToday } from '@/modules/workschd/utils/task-calendar'
import { useUserStore } from '@/stores/common/store_user'

const { t } = useI18n()
const $q = useQuasar()
const router = useRouter()
const userStore = useUserStore()

function openTask(task: AgendaTask) {
  if (!router?.push || !task.id) return
  void router.push({
    name: task.canManage ? 'TaskManage' : 'TaskListMobile',
    query: { taskId: String(task.id) },
  }).catch(() => undefined)
}

const loading = ref(true)
const error = ref(false)
const tasks = ref<AgendaTask[]>([])
const busyKey = ref('')

interface PendingRow {
  employeeId: number
  taskId: number
  helperName: string
  taskTitle: string
  timeLabel: string
}

const pendingRows = computed<PendingRow[]>(() => {
  const rows: PendingRow[] = []
  for (const task of tasks.value) {
    if (!task.canManage) continue
    for (const emp of task.taskEmployees) {
      if (emp.status !== 'PENDING') continue
      rows.push({
        employeeId: emp.id,
        taskId: task.id,
        helperName: emp.account?.username || String(emp.accountId),
        taskTitle: task.title,
        timeLabel: formatTaskRange(task),
      })
    }
  }
  return rows
})

const todayTasks = computed(() => tasks.value.filter((task) => overlapsLocalToday(task)))
const upcomingTasks = computed(() =>
  tasks.value.filter((task) => isLaterThanToday(task) && !overlapsLocalToday(task)),
)

const isEmpty = computed(
  () => !pendingRows.value.length && !todayTasks.value.length && !upcomingTasks.value.length,
)

function placeLabel(task: AgendaTask) {
  return task.shop?.name || task.team?.name || task.title
}

function formatTaskRange(task: { startDateTime: string; endDateTime: string }) {
  const start = date.formatDate(task.startDateTime, 'MM.DD HH:mm')
  const sameDay = date.isSameDate(task.startDateTime, task.endDateTime, 'day')
  const end = date.formatDate(task.endDateTime, sameDay ? 'HH:mm' : 'MM.DD HH:mm')
  return `${start}–${end}`
}

function approvedEmployees(task: AgendaTask) {
  return task.taskEmployees.filter((e) => e.status === 'APPROVED')
}

function ownEmployee(task: AgendaTask): AgendaTaskEmployee | undefined {
  const accountId = userStore.accountId
  if (!accountId) return undefined
  return task.taskEmployees.find((e) => e.accountId === Number(accountId) && e.status === 'APPROVED')
}

function ownApprovedAction(task: AgendaTask): 'in' | 'out' | null {
  const emp = ownEmployee(task)
  if (!emp) return null
  if (!emp.joinedAt) return 'in'
  if (!emp.leftAt) return 'out'
  return null
}

function attendanceLabel(emp: AgendaTaskEmployee) {
  if (!emp.joinedAt) return t('agenda.beforeCheckIn')
  if (!emp.leftAt) return t('agenda.working')
  return t('agenda.checkedOut')
}

function attendanceColor(emp: AgendaTaskEmployee) {
  if (!emp.joinedAt) return 'orange'
  if (!emp.leftAt) return 'positive'
  return 'grey-7'
}

function attendanceTime(emp: AgendaTaskEmployee) {
  if (!emp.joinedAt) return ''
  if (!emp.leftAt) return date.formatDate(emp.joinedAt, 'HH:mm')
  return date.formatDate(emp.leftAt, 'HH:mm')
}

function checkInSummary(task: AgendaTask) {
  const approved = approvedEmployees(task)
  const checkedIn = approved.filter((e) => e.joinedAt).length
  return t('agenda.checkInCount', { checkedIn, total: approved.length })
}

function formatShortTime(iso?: string | null) {
  if (!iso) return '-'
  return date.formatDate(iso, 'HH:mm')
}

async function load() {
  loading.value = true
  error.value = false
  try {
    const res = await taskApi.fetchAgenda()
    tasks.value = res.data.tasks ?? []
  } catch {
    error.value = true
    tasks.value = []
  } finally {
    loading.value = false
  }
}

async function run(key: string, action: () => Promise<unknown>) {
  busyKey.value = key
  try {
    await action()
  } catch (err: any) {
    $q.notify({ type: 'negative', message: err?.response?.data?.message || t('agenda.actionFailed') })
  } finally {
    await load()
    busyKey.value = ''
  }
}

function approve(row: PendingRow) {
  return run(`approve-${row.employeeId}`, () => taskApi.approveJoinRequest({ id: row.employeeId, taskId: row.taskId }))
}

function reject(row: PendingRow) {
  return run(`reject-${row.employeeId}`, () => taskApi.rejectJoinRequest({ id: row.employeeId, taskId: row.taskId }))
}

function toggleCheck(task: AgendaTask) {
  const emp = ownEmployee(task)
  if (!emp || busyKey.value) return
  const isOut = Boolean(emp.joinedAt)
  return run(`check-${emp.id}`, async () => {
    const res = isOut ? await taskApi.checkOut(emp.id) : await taskApi.checkIn(emp.id)
    if (isOut) {
      emp.leftAt = (res?.data as any)?.leftAt || new Date().toISOString()
    } else {
      emp.joinedAt = (res?.data as any)?.joinedAt || new Date().toISOString()
    }
    $q.notify({
      type: 'positive',
      message: isOut ? t('taskList.notify.checkOutSuccess') : t('taskList.notify.checkInSuccess'),
    })
  })
}

onMounted(() => {
  load()
})
</script>
