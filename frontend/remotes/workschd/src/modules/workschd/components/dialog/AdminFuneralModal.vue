<template>
  <div class="dialog-overlay" role="dialog" aria-modal="true" :aria-label="t('funeral.admin.title')" @click.self="$emit('close')">
    <div class="dialog-card medium">
      <div class="dialog-title">
        <div>
          <div class="text-h6">{{ t('funeral.admin.title') }}</div>
          <div class="text-caption text-grey-7">{{ t('funeral.admin.taskSubtitle', { id: taskId }) }}</div>
        </div>
        <q-btn icon="close" flat round dense :aria-label="t('common.close')" @click="$emit('close')" />
      </div>

      <div class="dialog-content">
        <!-- Task Info -->
        <div v-if="task" class="dialog-section">
          <div class="dialog-section__header">
            <q-icon name="info" size="18px" color="primary" />
            <span class="dialog-section__title">{{ t('events.basicInfo') }}</span>
          </div>
          <div class="funeral-admin-summary">
            <div class="summary-item">
              <span class="summary-label">{{ t('funeral.admin.status') }}</span>
              <span class="status-badge" :class="(task.status || '').toLowerCase()">{{ statusLabel(task.status) }}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">{{ t('funeral.admin.workers') }}</span>
              <span class="summary-value">{{ t('funeral.admin.workersCount', { current: task.currentWorkerCount ?? 0, total: task.workerCount }) }}</span>
            </div>
            <div class="summary-item">
              <span class="summary-label">{{ t('funeral.admin.titleLabel') }}</span>
              <span class="summary-value">{{ task.title }}</span>
            </div>
          </div>
        </div>

        <!-- Applicants Section -->
        <div class="dialog-section">
          <div class="dialog-section__header">
            <q-icon name="people" size="18px" color="primary" />
            <span class="dialog-section__title">{{ t('funeral.admin.applicants', { count: employees.length }) }}</span>
          </div>
          <div class="dialog-section__body">
            <!-- Loading -->
            <div v-if="loading" class="loading-row">
              <div class="mini-spinner"></div>
              <span>{{ t('funeral.loading') }}</span>
            </div>

            <!-- Applicants List -->
            <div v-else-if="employees.length > 0" class="funeral-admin-employees">
              <div class="list-header">
                <div class="filter-tabs">
                  <button
                    v-for="s in statusFilters"
                    :key="s.value"
                    type="button"
                    class="tab"
                    :class="{ active: activeFilter === s.value }"
                    @click="activeFilter = s.value"
                  >
                    {{ s.label }}
                  </button>
                </div>
              </div>

              <div
                v-for="emp in filteredEmployees"
                :key="emp.id"
                class="employee-row"
              >
                <div class="emp-avatar">{{ empInitial(emp) }}</div>
                <div class="emp-info">
                  <div class="emp-name">{{ emp.account?.username || t('funeral.admin.userFallback', { id: emp.accountId }) }}</div>
                  <div class="emp-meta">
                    <span v-if="emp.account?.email" class="emp-email">{{ emp.account.email }}</span>
                    <span class="emp-date">{{ t('funeral.admin.appliedAt', { date: formatDate(emp.appliedAt) }) }}</span>
                  </div>
                </div>
                <div class="emp-status">
                  <span class="status-dot" :class="(emp.status || '').toLowerCase()"></span>
                  <span class="status-text-sm">{{ statusLabel(emp.status) }}</span>
                </div>
                <div class="emp-actions">
                  <button
                    v-if="emp.status === 'PENDING'"
                    type="button"
                    class="action-btn approve"
                    :disabled="approving === emp.id"
                    @click="approve(emp)"
                  >
                    {{ t('funeral.admin.approve') }}
                  </button>
                  <button
                    v-if="emp.status === 'PENDING'"
                    type="button"
                    class="action-btn reject"
                    :disabled="rejecting === emp.id"
                    @click="reject(emp)"
                  >
                    {{ t('funeral.admin.reject') }}
                  </button>
                  <span v-if="emp.status === 'APPROVED'" class="approved-check">{{ t('funeral.admin.confirmed') }}</span>
                </div>
              </div>
            </div>

            <div v-else class="empty-employees">
              {{ t('funeral.admin.noApplicants') }}
            </div>
          </div>
        </div>
      </div>

      <div class="dialog-actions">
        <q-btn flat no-caps :label="t('common.close')" @click="$emit('close')" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import taskApi from '@/modules/workschd/api/api-task'

interface Props {
  taskId: number
}

const props = defineProps<Props>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const $q = useQuasar()
const task = ref<any | null>(null)
const employees = ref<any[]>([])
const loading = ref(false)
const approving = ref<number | null>(null)
const rejecting = ref<number | null>(null)
const activeFilter = ref('ALL')

const statusFilters = computed(() => [
  { label: t('funeral.admin.filter.all'), value: 'ALL' },
  { label: t('funeral.admin.filter.pending'), value: 'PENDING' },
  { label: t('funeral.admin.filter.approved'), value: 'APPROVED' },
  { label: t('funeral.admin.filter.rejected'), value: 'REJECTED' },
])

const filteredEmployees = computed(() => {
  if (activeFilter.value === 'ALL') return employees.value
  return employees.value.filter((e) => e.status === activeFilter.value)
})

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  void loadData()
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})

async function loadData() {
  loading.value = true
  try {
    const [taskRes, empRes] = await Promise.all([
      taskApi.getTaskById(props.taskId).catch(() => null),
      taskApi.getTaskEmployees(props.taskId)
    ])
    task.value = taskRes?.data ?? null
    employees.value = Array.isArray(empRes.data) ? empRes.data : ((empRes.data as any)?.content ?? [])
  } catch (e) {
    console.error('Failed to load task data:', e)
    $q.notify({ type: 'negative', message: t('task.manage.notify.fetchFailed') })
  } finally {
    loading.value = false
  }
}

async function approve(emp: any) {
  if (approving.value === emp.id) return
  approving.value = emp.id
  try {
    await taskApi.approveJoinRequest({ id: emp.id, taskId: props.taskId })
    emp.status = 'APPROVED'
    if (task.value) {
      task.value.currentWorkerCount = (task.value.currentWorkerCount ?? 0) + 1
    }
    $q.notify({ type: 'positive', message: t('task.manage.notify.approveSuccess') })
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e?.response?.data?.message || t('task.manage.notify.approveFailed') })
  } finally {
    approving.value = null
  }
}

async function reject(emp: any) {
  if (rejecting.value === emp.id) return
  rejecting.value = emp.id
  try {
    await taskApi.rejectJoinRequest({ id: emp.id, taskId: props.taskId })
    emp.status = 'REJECTED'
    $q.notify({ type: 'info', message: t('task.manage.notify.rejectSuccess') })
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e?.response?.data?.message || t('task.manage.notify.rejectFailed') })
  } finally {
    rejecting.value = null
  }
}

function empInitial(emp: any): string {
  const name = emp.account?.username || ''
  return name.charAt(0) || '?'
}

function statusLabel(status: string): string {
  if (!status) return '-'
  const key = 'funeral.taskStatus.' + status
  const translated = t(key)
  return translated === key ? status : translated
}

function formatDate(iso: string): string {
  if (!iso) return ''
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return ''
  return parsed.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })
}
</script>
