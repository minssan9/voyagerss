<template>
  <WorkschdPage
    :title="t('admin.title')"
    :subtitle="t('admin.subtitle')"
    test-id="admin-dashboard"
    body-class="admin-dashboard"
  >
    <template #actions>
      <q-btn
        flat
        round
        dense
        color="primary"
        icon="refresh"
        :aria-label="t('admin.refresh')"
        :loading="loading"
        @click="refreshData"
      />
    </template>

    <q-pull-to-refresh :disable="!$q.screen.lt.md" @refresh="handlePullRefresh">
      <!-- Statistics KPI Cards FIRST (2-col on mobile, 4-col on desktop) — Clickable Drill-Down -->
      <div v-if="loading && statistics.totalTasks === 0 && teams.length === 0" class="row q-col-gutter-sm q-mb-md">
        <div v-for="idx in 4" :key="idx" class="col-6 col-md-3">
          <q-card class="workschd-kpi-card">
            <q-card-section>
              <q-skeleton type="text" width="40%" height="26px" />
              <q-skeleton type="text" width="70%" />
            </q-card-section>
          </q-card>
        </div>
      </div>

      <div v-else class="row q-col-gutter-sm q-mb-md">
        <div v-for="kpi in kpiCards" :key="kpi.key" class="col-6 col-md-3">
          <router-link :to="kpi.to" class="workschd-kpi-link">
            <q-card class="workschd-kpi-card workschd-kpi-card--clickable">
              <q-card-section>
                <div class="workschd-kpi-card__row">
                  <div :class="['workschd-kpi-icon', `workschd-kpi-icon--${kpi.color}`]">
                    <q-icon :name="kpi.icon" size="20px" aria-hidden="true" />
                  </div>
                  <div class="min-width-0">
                    <div class="workschd-kpi-card__value">{{ kpi.value }}</div>
                    <div class="workschd-kpi-card__label">{{ kpi.label }}</div>
                  </div>
                </div>
              </q-card-section>
            </q-card>
          </router-link>
        </div>
      </div>

      <!-- Needs Attention (Urgent Understaffed Tasks + Pending Approvals) -->
      <q-card v-if="attentionItems.length > 0" class="workschd-attention-card q-mb-md">
        <q-card-section>
          <div class="workschd-detail-header q-mb-sm">
            <div class="workschd-section-title q-mb-none">
              <q-icon name="priority_high" size="18px" color="orange" />
              {{ t('admin.needsAttention') }}
            </div>
            <q-chip dense color="orange" text-color="white" size="sm">
              {{ attentionItems.length }}
            </q-chip>
          </div>

          <div class="workschd-attention-list">
            <router-link
              v-for="item in attentionItems"
              :key="item.key"
              :to="item.to"
              class="workschd-attention-item"
            >
              <div :class="['workschd-kpi-icon', `workschd-kpi-icon--${item.color}`]">
                <q-icon :name="item.icon" size="18px" aria-hidden="true" />
              </div>
              <div class="min-width-0 col">
                <div class="workschd-attention-item__title">{{ item.title }}</div>
                <div class="workschd-attention-item__desc">{{ item.description }}</div>
              </div>
              <q-icon name="chevron_right" size="20px" color="grey-6" aria-hidden="true" />
            </router-link>
          </div>
        </q-card-section>
      </q-card>

      <!-- Quick Navigation Hub -->
      <q-card class="q-mb-md">
        <q-card-section>
          <div class="workschd-section-title">{{ t('admin.adminMenu') }}</div>
          <div class="workschd-quick-grid">
            <router-link :to="{ name: 'TeamManage' }" class="workschd-quick-tile">
              <div class="workschd-kpi-icon workschd-kpi-icon--blue">
                <q-icon name="groups" size="18px" aria-hidden="true" />
              </div>
              <span>{{ t('routes.teamManage') }}</span>
            </router-link>
            <router-link :to="{ name: 'ShopManage' }" class="workschd-quick-tile">
              <div class="workschd-kpi-icon workschd-kpi-icon--orange">
                <q-icon name="store" size="18px" aria-hidden="true" />
              </div>
              <span>{{ t('routes.shopManage') }}</span>
            </router-link>
            <router-link :to="{ name: 'TaskManage' }" class="workschd-quick-tile">
              <div class="workschd-kpi-icon workschd-kpi-icon--green">
                <q-icon name="assignment" size="18px" aria-hidden="true" />
              </div>
              <span>{{ t('routes.taskManage') }}</span>
            </router-link>
            <router-link :to="{ name: 'WorkschdSettings' }" class="workschd-quick-tile">
              <div class="workschd-kpi-icon workschd-kpi-icon--teal">
                <q-icon name="tune" size="18px" aria-hidden="true" />
              </div>
              <span>{{ t('routes.workschdSettings') }}</span>
            </router-link>
            <router-link v-if="isSuperAdmin" to="/admin/rbac" class="workschd-quick-tile">
              <div class="workschd-kpi-icon workschd-kpi-icon--purple">
                <q-icon name="admin_panel_settings" size="18px" aria-hidden="true" />
              </div>
              <span>{{ t('admin.rbacManage') }}</span>
            </router-link>
            <router-link v-if="isSuperAdmin" to="/admin/config" class="workschd-quick-tile">
              <div class="workschd-kpi-icon workschd-kpi-icon--indigo">
                <q-icon name="settings" size="18px" aria-hidden="true" />
              </div>
              <span>{{ t('admin.systemSettings') }}</span>
            </router-link>
          </div>
          <div v-if="!isSuperAdmin" class="text-caption text-grey-7 q-mt-sm">
            {{ t('admin.moduleAdminHint') }}
          </div>
        </q-card-section>
      </q-card>

      <!-- Teams Overview (Responsive Cards on mobile, Table on desktop) -->
      <q-card class="q-mb-md">
        <q-card-section>
          <div class="workschd-detail-header">
            <div class="workschd-section-title q-mb-none">{{ t('admin.teamsOverview') }}</div>
            <q-btn
              flat
              no-caps
              dense
              color="primary"
              icon="add"
              class="workschd-btn-tonal"
              :label="t('team.manage.registerNewTeam')"
              @click="router.push({ name: 'TeamManage' })"
            />
          </div>

          <div v-if="teams.length === 0" class="workschd-empty">
            <q-icon name="groups" size="36px" />
            <div>{{ t('admin.noTeams') }}</div>
          </div>

          <template v-else>
            <!-- Mobile Card List -->
            <div v-if="$q.screen.lt.md" class="workschd-mobile-list">
              <div v-for="team in teams" :key="team.id" class="workschd-mobile-card">
                <div class="workschd-mobile-card__header">
                  <div class="min-width-0">
                    <h3 class="workschd-mobile-card__title">{{ team.name }}</h3>
                    <p class="workschd-mobile-card__subtitle">{{ team.region || '-' }}</p>
                  </div>
                  <q-chip
                    v-if="(team.joinRequests?.length ?? 0) > 0"
                    dense
                    color="orange"
                    text-color="white"
                    size="sm"
                  >
                    {{ t('team.manage.grid.pendingRequests') }} {{ team.joinRequests?.length }}
                  </q-chip>
                </div>
                <div class="workschd-mobile-card__meta">
                  <span class="workschd-mobile-card__meta-item">
                    <q-icon name="people" size="15px" />
                    {{ t('admin.columns.members') }} {{ team.memberCount ?? 0 }}
                  </span>
                  <span v-if="team.scheduleType" class="workschd-mobile-card__meta-item">
                    <q-icon name="schedule" size="15px" />
                    {{ team.scheduleType }}
                  </span>
                </div>
                <div class="workschd-mobile-card__actions">
                  <q-btn
                    flat
                    no-caps
                    class="workschd-btn-tonal"
                    icon="visibility"
                    :label="t('admin.viewTeam')"
                    @click="viewTeam(team.id!)"
                  />
                  <div class="workschd-mobile-card__actions-end">
                    <q-btn
                      flat
                      no-caps
                      color="secondary"
                      icon="edit"
                      :label="t('admin.editTeam')"
                      @click="editTeam(team.id!)"
                    />
                  </div>
                </div>
              </div>
            </div>

            <!-- Desktop Table -->
            <q-table
              v-else
              :rows="teams"
              :columns="teamColumns"
              row-key="id"
              flat
              bordered
              :pagination="{ rowsPerPage: 10 }"
            >
              <template #body-cell-pending="props">
                <q-td :props="props">
                  <q-chip
                    :color="(props.row.joinRequests?.length ?? 0) > 0 ? 'orange' : 'grey-4'"
                    :text-color="(props.row.joinRequests?.length ?? 0) > 0 ? 'white' : 'grey-8'"
                    dense
                  >
                    {{ props.row.joinRequests?.length ?? 0 }}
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
                    :aria-label="t('admin.viewTeam')"
                    @click="viewTeam(props.row.id)"
                  />
                  <q-btn
                    flat
                    dense
                    round
                    icon="edit"
                    color="secondary"
                    :aria-label="t('admin.editTeam')"
                    @click="editTeam(props.row.id)"
                  />
                </q-td>
              </template>
            </q-table>
          </template>
        </q-card-section>
      </q-card>

      <!-- Distribution Charts Row -->
      <div class="row q-col-gutter-md q-mb-md">
        <div class="col-12 col-md-6">
          <q-card>
            <q-card-section>
              <div class="workschd-section-title">{{ t('admin.taskStatusDistribution') }}</div>
              <div v-if="statistics.tasksByStatus.length === 0" class="text-center text-grey-7 q-py-md">
                {{ t('admin.noData') }}
              </div>
              <div v-else class="workschd-dist-list">
                <div v-for="status in statistics.tasksByStatus" :key="status.status">
                  <div class="workschd-dist-item__head">
                    <span class="workschd-dist-item__label">{{ getTaskStatusLabel(status.status) }}</span>
                    <span class="workschd-dist-item__val">{{ status.count }} ({{ progressPercent(status.count) }}%)</span>
                  </div>
                  <q-linear-progress
                    :value="progressRatio(status.count)"
                    :color="getTaskStatusColor(status.status)"
                    size="8px"
                    rounded
                  />
                </div>
              </div>
            </q-card-section>
          </q-card>
        </div>

        <div class="col-12 col-md-6">
          <q-card>
            <q-card-section>
              <div class="workschd-section-title">{{ t('admin.tasksByRegion') }}</div>
              <div v-if="statistics.tasksByRegion.length === 0" class="text-center text-grey-7 q-py-md">
                {{ t('admin.noData') }}
              </div>
              <div v-else class="workschd-dist-list">
                <div v-for="region in statistics.tasksByRegion.slice(0, 8)" :key="region.region">
                  <div class="workschd-dist-item__head">
                    <span class="workschd-dist-item__label">{{ region.region }}</span>
                    <span class="workschd-dist-item__val">{{ region.count }} ({{ progressPercent(region.count) }}%)</span>
                  </div>
                  <q-linear-progress
                    :value="progressRatio(region.count)"
                    color="primary"
                    size="8px"
                    rounded
                  />
                </div>
              </div>
            </q-card-section>
          </q-card>
        </div>
      </div>

      <!-- Recent Activity -->
      <q-card>
        <q-card-section>
          <div class="workschd-section-title">{{ t('admin.recentActivity') }}</div>
          <q-list separator>
            <q-item v-for="activity in recentActivities" :key="activity.id" class="q-px-none">
              <q-item-section avatar>
                <q-avatar :icon="activity.icon" :color="activity.color" text-color="white" size="34px" />
              </q-item-section>
              <q-item-section>
                <q-item-label class="text-weight-medium">{{ activity.title }}</q-item-label>
                <q-item-label caption>{{ activity.description }}</q-item-label>
              </q-item-section>
              <q-item-section side>
                <q-item-label caption>{{ formatDate(activity.timestamp) }}</q-item-label>
              </q-item-section>
            </q-item>
            <q-item v-if="recentActivities.length === 0">
              <q-item-section class="text-center text-grey-7">
                {{ t('admin.noRecentActivity') }}
              </q-item-section>
            </q-item>
          </q-list>
        </q-card-section>
      </q-card>
    </q-pull-to-refresh>
  </WorkschdPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useQuasar } from 'quasar'
import { formatDistanceToNow } from 'date-fns'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import apiStatistics, { DashboardStatistics, RecentActivity } from '@/modules/workschd/api/api-statistics'
import apiTeam, { TeamDTO } from '@/modules/workschd/api/api-team'
import apiTask from '@/modules/workschd/api/api-task'
import { Task } from '@/types/workschd/task'
import { useUserStore } from '@/stores/common/store_user'
import { TaskStatus, getTaskStatusLabel, getTaskStatusColor } from '@/types/workschd/status'

const { t } = useI18n()
const router = useRouter()
const $q = useQuasar()
const userStore = useUserStore()

const isSuperAdmin = computed(() =>
  Boolean(userStore.rbacProfile?.isSuperAdmin || userStore.rbacProfile?.roles?.some((role) => role.code === 'SUPER_ADMIN'))
)

const loading = ref(false)

const statistics = ref<DashboardStatistics>({
  totalTasks: 0,
  openTasks: 0,
  closedTasks: 0,
  cancelledTasks: 0,
  totalWorkers: 0,
  activeWorkers: 0,
  totalTeams: 0,
  activeTeams: 0,
  totalNotifications: 0,
  unreadNotifications: 0,
  tasksByStatus: [],
  tasksByRegion: [],
  workersByTeam: [],
  recentActivities: []
})

const recentActivities = ref<RecentActivity[]>([])
const teams = ref<TeamDTO[]>([])
const upcomingTasks = ref<Task[]>([])

const kpiCards = computed(() => [
  { key: 'totalTasks', icon: 'assignment', color: 'blue', value: statistics.value.totalTasks, label: t('admin.stats.totalTasks'), to: { name: 'TaskManage' } },
  { key: 'openTasks', icon: 'schedule', color: 'green', value: statistics.value.openTasks, label: t('admin.stats.openTasks'), to: { name: 'TaskManage', query: { status: TaskStatus.OPEN } } },
  { key: 'closedTasks', icon: 'check_circle', color: 'teal', value: statistics.value.closedTasks, label: t('admin.stats.closedTasks'), to: { name: 'TaskManage', query: { status: TaskStatus.CLOSED } } },
  { key: 'cancelledTasks', icon: 'cancel', color: 'red', value: statistics.value.cancelledTasks, label: t('admin.stats.cancelledTasks'), to: { name: 'TaskManage', query: { status: TaskStatus.CANCELLED } } },
  { key: 'totalWorkers', icon: 'group', color: 'orange', value: statistics.value.totalWorkers, label: t('admin.stats.totalWorkers'), to: { name: 'TeamManage' } },
  { key: 'activeWorkers', icon: 'how_to_reg', color: 'purple', value: statistics.value.activeWorkers, label: t('admin.stats.activeWorkers'), to: { name: 'TeamManage' } },
  { key: 'totalTeams', icon: 'groups', color: 'indigo', value: statistics.value.totalTeams, label: t('admin.stats.totalTeams'), to: { name: 'TeamManage' } },
  { key: 'activeTeams', icon: 'verified', color: 'pink', value: statistics.value.activeTeams, label: t('admin.stats.activeTeams'), to: { name: 'TeamManage' } },
])

interface AttentionItem {
  key: string
  icon: string
  color: string
  title: string
  description: string
  to: any
}

const attentionItems = computed<AttentionItem[]>(() => {
  const items: AttentionItem[] = []
  const now = Date.now()
  const next24h = now + 24 * 60 * 60 * 1000

  for (const team of teams.value) {
    const pendingCount = team.joinRequests?.length ?? 0
    if (pendingCount > 0 && team.id) {
      items.push({
        key: `team-pending-${team.id}`,
        icon: 'how_to_reg',
        color: 'orange',
        title: team.name || `#${team.id}`,
        description: t('admin.attention.teamPending', { count: pendingCount }),
        to: { name: 'TeamManage', query: { teamId: String(team.id), approve: 'true' } },
      })
    }
  }

  for (const task of upcomingTasks.value) {
    if (!task.id) continue
    const isOpen = task.status === TaskStatus.OPEN || task.status === TaskStatus.SCHEDULED
    const startMs = task.startDateTime ? new Date(task.startDateTime).getTime() : NaN
    const isWithin24h = !Number.isNaN(startMs) && startMs >= now - 3600000 && startMs <= next24h
    const missingWorkers = Math.max(0, (task.workerCount ?? 0) - (task.currentWorkerCount ?? 0))

    if (isOpen && isWithin24h && missingWorkers > 0) {
      items.push({
        key: `task-understaffed-${task.id}`,
        icon: 'warning_amber',
        color: 'red',
        title: task.title,
        description: t('admin.attention.understaffedTask', {
          current: task.currentWorkerCount ?? 0,
          total: task.workerCount ?? 0,
        }),
        to: { name: 'TaskManage', query: { taskId: String(task.id) } },
      })
    }
  }

  return items.slice(0, 6)
})

const teamColumns = computed(() => [
  { name: 'id', label: t('admin.columns.id'), field: 'id', align: 'left' as const },
  { name: 'name', label: t('admin.columns.teamName'), field: 'name', align: 'left' as const },
  { name: 'region', label: t('admin.columns.region'), field: 'region', align: 'left' as const },
  { name: 'members', label: t('admin.columns.members'), field: (row: TeamDTO) => row.memberCount ?? 0, align: 'center' as const },
  { name: 'pending', label: t('team.manage.grid.pendingRequests'), field: (row: TeamDTO) => row.joinRequests?.length ?? 0, align: 'center' as const },
  { name: 'actions', label: t('admin.columns.actions'), field: 'actions', align: 'center' as const },
])

function progressRatio(count: number): number {
  if (!statistics.value.totalTasks) return 0
  return Math.min(1, Math.max(0, count / statistics.value.totalTasks))
}

function progressPercent(count: number): number {
  return Math.round(progressRatio(count) * 100)
}

async function handlePullRefresh(done: () => void) {
  try {
    await refreshData()
  } finally {
    done()
  }
}

async function refreshData() {
  loading.value = true
  try {
    const [statsResult, teamsResult, tasksResult] = await Promise.allSettled([
      apiStatistics.getDashboardStatistics(),
      apiTeam.getTeams({ page: 0, size: 20 }),
      typeof apiTask?.fetchTasks === 'function'
        ? apiTask.fetchTasks({ page: 0, size: 25, status: TaskStatus.OPEN, sort: 'start_asc' })
        : Promise.resolve({ data: { content: [] } }),
    ])

    if (statsResult.status === 'fulfilled') {
      statistics.value = statsResult.value.data
      recentActivities.value = statsResult.value.data.recentActivities ?? []
    } else {
      const error: any = statsResult.reason
      $q.notify({
        type: 'negative',
        message: t('admin.notifyLoadFailed'),
        caption: error?.response?.data?.message || error?.message,
        position: 'top'
      })
    }

    if (teamsResult.status === 'fulfilled') {
      const payload = teamsResult.value.data
      teams.value = Array.isArray(payload) ? payload : (payload?.content ?? [])
    }

    if (tasksResult.status === 'fulfilled') {
      const payload: any = tasksResult.value?.data
      upcomingTasks.value = Array.isArray(payload) ? payload : (payload?.content ?? [])
    }
  } finally {
    loading.value = false
  }
}

function formatDate(value: Date | string): string {
  if (!value) return '-'
  const dateObj = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(dateObj.getTime())) return '-'
  return formatDistanceToNow(dateObj, { addSuffix: true })
}

function viewTeam(teamId: number) {
  router.push({ name: 'TeamManage', query: { teamId: String(teamId) } })
}

function editTeam(teamId: number) {
  router.push({ name: 'TeamManage', query: { teamId: String(teamId), edit: 'true' } })
}

onMounted(() => {
  void refreshData()
})
</script>
