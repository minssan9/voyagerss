<template>
  <WorkschdPage
    :title="t('team.manage.title')"
    :subtitle="t('team.manage.pageSubtitle')"
    test-id="team-manage-page"
  >
    <template #actions>
      <q-btn
        flat
        round
        dense
        color="grey-7"
        icon="refresh"
        :aria-label="t('team.manage.refreshTeams')"
        :loading="isLoadingTeams"
        @click="fetchTeams"
      />
      <q-btn
        class="workschd-btn"
        unelevated
        no-caps
        dense
        icon="add"
        :label="t('team.manage.registerNewTeam')"
        @click="openCreateTeamDialog"
      />
    </template>

    <q-pull-to-refresh :disable="!$q.screen.lt.md" @refresh="handlePullRefresh">
      <!-- Search Bar -->
      <div class="workschd-crud-bar">
        <q-input
          v-model="searchQuery"
          :placeholder="t('team.manage.searchPlaceholder')"
          outlined
          dense
          clearable
          class="workschd-crud-bar__search"
          @keyup.enter="onSearch"
          @clear="onSearch"
        >
          <template #prepend>
            <q-icon name="search" />
          </template>
        </q-input>
      </div>

      <!-- Teams List (Mobile Cards / Desktop Table) -->
      <div class="q-mb-md">
        <div v-if="isLoadingTeams && teams.length === 0 && $q.screen.lt.md" class="workschd-mobile-list">
          <div v-for="idx in 3" :key="idx" class="workschd-mobile-card">
            <q-skeleton type="text" width="55%" height="22px" />
            <q-skeleton type="text" width="40%" />
            <q-skeleton type="rect" height="38px" class="q-mt-sm" />
          </div>
        </div>
        <div v-else-if="!isLoadingTeams && filteredTeams.length === 0" class="workschd-empty">
          <q-icon name="groups" size="40px" />
          <div>{{ t('team.manage.empty') }}</div>
        </div>

      <!-- Mobile Card Layout -->
      <div v-else-if="$q.screen.lt.md" class="workschd-mobile-list">
        <div
          v-for="team in filteredTeams"
          :key="team.id"
          class="workschd-mobile-card workschd-mobile-card--interactive"
          :class="{ 'workschd-mobile-card--selected': selectedTeamForDetails?.id === team.id }"
          @click="selectTeamForDetails(team)"
        >
          <div class="workschd-mobile-card__header">
            <div class="min-width-0">
              <h3 class="workschd-mobile-card__title">{{ team.name }}</h3>
              <p class="workschd-mobile-card__subtitle">
                {{ team.region || '-' }}
                <span v-if="team.scheduleType"> · {{ team.scheduleType }}</span>
              </p>
            </div>
            <div class="row items-center no-wrap q-gutter-xs">
              <q-chip
                v-if="(team.joinRequests?.length ?? 0) > 0"
                dense
                color="orange"
                text-color="white"
                size="sm"
              >
                {{ t('team.manage.grid.pendingRequests') }} {{ team.joinRequests?.length }}
              </q-chip>
              <q-icon name="chevron_right" size="20px" color="grey-6" aria-hidden="true" />
            </div>
          </div>

          <div class="workschd-mobile-card__meta">
            <span class="workschd-mobile-card__meta-item">
              <q-icon name="people" size="16px" />
              {{ t('team.manage.grid.members') }}: {{ team.memberCount ?? 0 }}
            </span>
            <span v-if="team.location" class="workschd-mobile-card__meta-item">
              <q-icon name="place" size="16px" />
              {{ team.location }}
            </span>
          </div>

          <div class="workschd-mobile-card__actions" @click.stop>
            <q-btn
              flat
              no-caps
              class="workschd-btn-tonal"
              icon="content_copy"
              :label="t('team.manage.grid.copyInvite')"
              @click="generateAndCopyInviteLink(team)"
            />
            <q-btn
              v-if="(team.joinRequests?.length ?? 0) > 0"
              flat
              no-caps
              class="workschd-btn-tonal--warning"
              icon="how_to_reg"
              :label="`${t('team.manage.grid.viewRequests')} (${team.joinRequests?.length})`"
              @click="openApprovalDialog(team)"
            />
            <div class="workschd-mobile-card__actions-end">
              <q-btn
                flat
                round
                color="secondary"
                icon="edit"
                :aria-label="t('team.manage.editTeam')"
                @click="openEditTeamDialog(team)"
              />
              <q-btn
                flat
                round
                color="negative"
                icon="delete"
                :aria-label="t('team.manage.deleteTeam')"
                @click="confirmDeleteTeam(team)"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Desktop Table Layout -->
      <q-card v-else flat bordered>
        <q-table
          :rows="filteredTeams"
          :columns="teamColumns"
          row-key="id"
          flat
          :loading="isLoadingTeams"
          hide-pagination
          :rows-per-page-options="[0]"
          @row-click="(_, row) => selectTeamForDetails(row)"
        >
          <template #body-cell-name="props">
            <q-td :props="props">
              <span class="clickable-cell text-weight-medium">{{ props.row.name }}</span>
            </q-td>
          </template>

          <template #body-cell-pendingRequests="props">
            <q-td :props="props">
              <q-btn
                v-if="(props.row.joinRequests?.length ?? 0) > 0"
                unelevated
                dense
                no-caps
                color="orange"
                size="sm"
                :label="`${t('team.manage.grid.viewRequests')} (${props.row.joinRequests.length})`"
                @click.stop="openApprovalDialog(props.row)"
              />
              <span v-else class="text-grey-6">0</span>
            </q-td>
          </template>

          <template #body-cell-inviteLink="props">
            <q-td :props="props">
              <q-btn
                flat
                dense
                no-caps
                color="primary"
                icon="content_copy"
                :label="t('team.manage.grid.copyInvite')"
                @click.stop="generateAndCopyInviteLink(props.row)"
              />
            </q-td>
          </template>

          <template #body-cell-actions="props">
            <q-td :props="props">
              <q-btn
                flat
                dense
                round
                icon="edit"
                color="primary"
                :aria-label="t('team.manage.editTeam')"
                @click.stop="openEditTeamDialog(props.row)"
              />
              <q-btn
                flat
                dense
                round
                icon="delete"
                color="negative"
                :aria-label="t('team.manage.deleteTeam')"
                @click.stop="confirmDeleteTeam(props.row)"
              />
            </q-td>
          </template>
        </q-table>
      </q-card>

      <Pagination
        v-if="teamsTotalCount > 0"
        :total-items="teamsTotalCount"
        :initial-page="teamsPageRequest.page + 1"
        :initial-page-size="teamsPageRequest.size"
        :emit-on-mount="false"
        @page-change="onTeamPageChange"
      />
    </div>

    <!-- Team Details Section -->
    <div v-if="selectedTeamForDetails" ref="detailsSectionRef" class="workschd-detail-card q-mt-md">
      <div class="workschd-detail-header">
        <div>
          <h2 class="q-my-none text-h6">{{ selectedTeamForDetails.name }}</h2>
          <div class="text-caption text-grey-7">
            {{ t('team.manage.teamDetails') }}
            <span v-if="selectedTeamForDetails.region"> · {{ selectedTeamForDetails.region }}</span>
          </div>
        </div>
        <div class="row items-center q-gutter-xs">
          <q-btn
            flat
            dense
            no-caps
            class="workschd-btn-tonal"
            icon="edit"
            :label="t('common.edit')"
            @click="openEditTeamDialog(selectedTeamForDetails)"
          />
          <q-btn
            flat
            round
            color="grey-7"
            icon="close"
            :aria-label="t('common.close')"
            @click="selectedTeamForDetails = null"
          />
        </div>
      </div>

      <q-tabs
        v-model="activeTab"
        class="text-primary workschd-detail-tabs"
        indicator-color="primary"
        align="justify"
        no-caps
      >
        <q-tab name="members" icon="people" :label="t('team.manage.tabs.members')" />
        <q-tab name="shop" icon="store" :label="t('team.manage.tabs.shop')" />
        <q-tab name="accountWorkHour" icon="tune" :label="t('team.manage.tabs.accountWorkHour')" />
      </q-tabs>

      <q-tab-panels v-model="activeTab" class="bg-transparent">
        <q-tab-panel name="members" class="q-px-none q-pt-sm">
          <TeamMembersGrid
            :team-id="selectedTeamForDetails.id!"
            :team-name="selectedTeamForDetails.name"
            :members="teamMembers"
            :total-count="membersTotalCount"
            :page-request="membersPageRequest"
            :loading="isLoadingMembers"
            @grid-ready="onMemberGridReady"
            @page-change="onMemberPageChange"
          />
        </q-tab-panel>
        <q-tab-panel name="shop" class="q-px-none q-pt-sm">
          <TeamManageShop :team-id="selectedTeamForDetails.id!" />
        </q-tab-panel>
        <q-tab-panel name="accountWorkHour" class="q-px-none q-pt-sm">
          <TeamScheduleConfig :team-id="selectedTeamForDetails.id!" />
        </q-tab-panel>
      </q-tab-panels>
    </div>
    </q-pull-to-refresh>

    <!-- Mobile Quick Create FAB -->
    <div v-if="$q.screen.lt.md" class="workschd-mobile-fab">
      <q-btn
        fab
        color="primary"
        icon="add"
        :aria-label="t('team.manage.registerNewTeam')"
        @click="openCreateTeamDialog"
      />
    </div>

    <!-- Registration / Edit Dialog -->
    <TeamRegistrationDialog
      v-model="showTeamFormDialog"
      :team="editingTeam"
      @team-registered="onTeamRegistered"
      @team-updated="onTeamUpdated"
    />

    <!-- Approval Dialog -->
    <TeamApproveDialog
      v-model="approvalDialog"
      :selected-team="selectedTeam"
      @request-approved="handleRequestApproved"
      @request-rejected="handleRequestRejected"
    />
  </WorkschdPage>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQuasar, date } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useUserStore } from '@/stores/common/store_user'
import TeamApproveDialog from '@/modules/workschd/components/dialog/TeamApproveDialog.vue'
import TeamRegistrationDialog from '@/modules/workschd/components/dialog/TeamRegistrationDialog.vue'
import TeamScheduleConfig from '@/modules/workschd/components/team/TeamManageScheduleConfig.vue'
import TeamManageShop from '@/modules/workschd/components/team/TeamManageShop.vue'
import Pagination from '@/components/common/Pagination.vue'
import apiTeam, { TeamDTO, TeamMemberParams } from '@/modules/workschd/api/api-team'
import { PageDTO } from '@/api/common/api-common'
import TeamMembersGrid from '@/modules/workschd/components/team/TeamMembers.vue'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'

const $q = useQuasar()
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
let searchDebounceTimer: ReturnType<typeof setTimeout> | null = null

const showTeamFormDialog = ref(false)
const editingTeam = ref<TeamDTO | null>(null)
const approvalDialog = ref(false)
const selectedTeam = ref<TeamDTO | null>(null)
const selectedTeamForDetails = ref<TeamDTO | null>(null)
const detailsSectionRef = ref<HTMLElement | null>(null)
const activeTab = ref('members')
const teamMembers = ref<TeamDTO[]>([])
const teams = ref<TeamDTO[]>([])
const searchQuery = ref('')
const isLoadingTeams = ref(false)
const isLoadingMembers = ref(false)

const teamsTotalCount = ref(0)
const membersTotalCount = ref(0)
const teamsPageRequest = ref<PageDTO>({
  page: 0,
  size: 10,
  sort: 'id,desc'
})
const membersPageRequest = ref<PageDTO>({
  page: 0,
  size: 10,
  sort: 'id,desc'
})

const filteredTeams = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return teams.value
  return teams.value.filter((team) =>
    (team.name || '').toLowerCase().includes(q)
    || (team.region || '').toLowerCase().includes(q)
    || (team.location || '').toLowerCase().includes(q)
  )
})

const teamColumns = computed(() => [
  { name: 'name', label: t('team.manage.grid.teamName'), field: 'name', align: 'left' as const, sortable: true },
  { name: 'region', label: t('team.manage.grid.region'), field: 'region', align: 'left' as const, sortable: true },
  { name: 'scheduleType', label: t('team.manage.grid.scheduleType'), field: 'scheduleType', align: 'left' as const },
  { name: 'memberCount', label: t('team.manage.grid.members'), field: (row: TeamDTO) => row.memberCount ?? 0, align: 'center' as const },
  { name: 'pendingRequests', label: t('team.manage.grid.pendingRequests'), field: (row: TeamDTO) => row.joinRequests?.length ?? 0, align: 'center' as const },
  { name: 'createdAt', label: t('team.manage.grid.createdAt'), field: (row: TeamDTO) => formatCreatedAt(row.createdAt), align: 'left' as const },
  { name: 'inviteLink', label: t('team.manage.grid.inviteLink'), field: 'id', align: 'center' as const },
  { name: 'actions', label: t('team.manage.grid.actions'), field: 'actions', align: 'right' as const },
])

function formatCreatedAt(val?: string): string {
  if (!val) return '-'
  return date.formatDate(val, 'YYYY-MM-DD')
}

async function fetchTeams(params?: Partial<TeamDTO>) {
  isLoadingTeams.value = true
  try {
    const requestParams: TeamDTO = {
      page: teamsPageRequest.value.page,
      size: teamsPageRequest.value.size,
      ...params
    }

    if (searchQuery.value.trim()) {
      requestParams.name = searchQuery.value.trim()
    }

    if (teamsPageRequest.value.sort) {
      const sortParts = teamsPageRequest.value.sort.split(',')
      if (sortParts.length === 2) {
        requestParams.sort = `${sortParts[0]},${sortParts[1]}`
      }
    }

    const response = await apiTeam.getTeams(requestParams)
    if (response.data.content) {
      teams.value = response.data.content
      teamsTotalCount.value = response.data.totalElements
    } else if (Array.isArray(response.data)) {
      teams.value = response.data
      teamsTotalCount.value = response.data.length
    }

    if (selectedTeamForDetails.value?.id) {
      const refreshed = teams.value.find((item) => item.id === selectedTeamForDetails.value?.id)
      if (refreshed) selectedTeamForDetails.value = refreshed
    }
  } catch {
    $q.notify({ type: 'negative', message: t('team.manage.fetchFailed') })
  } finally {
    isLoadingTeams.value = false
  }
}

function onSearch() {
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer)
    searchDebounceTimer = null
  }
  teamsPageRequest.value.page = 0
  void fetchTeams()
}

watch(searchQuery, () => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
  searchDebounceTimer = setTimeout(() => {
    teamsPageRequest.value.page = 0
    void fetchTeams()
  }, 300)
})

onBeforeUnmount(() => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer)
})

function onTeamPageChange(pageRequest: PageDTO) {
  teamsPageRequest.value = { ...teamsPageRequest.value, ...pageRequest }
  void fetchTeams()
}

function syncTeamQueryToUrl() {
  if (!router?.replace || !route) return
  const nextQuery: Record<string, string> = {}
  if (selectedTeamForDetails.value?.id) nextQuery.teamId = String(selectedTeamForDetails.value.id)
  if (selectedTeamForDetails.value?.id && activeTab.value && activeTab.value !== 'members') {
    nextQuery.tab = activeTab.value
  }
  if (searchQuery.value.trim()) nextQuery.q = searchQuery.value.trim()
  void router.replace({ query: nextQuery }).catch(() => undefined)
}

async function handlePullRefresh(done: () => void) {
  try {
    await fetchTeams()
  } finally {
    done()
  }
}

function selectTeamForDetails(team: TeamDTO, initialTab = 'members') {
  selectedTeamForDetails.value = team
  activeTab.value = initialTab
  membersPageRequest.value = {
    page: 0,
    size: 10,
    sort: 'id,desc'
  }
  syncTeamQueryToUrl()
  void fetchTeamMembers()
  void nextTick(() => {
    detailsSectionRef.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  })
}

watch(activeTab, () => {
  if (selectedTeamForDetails.value?.id) syncTeamQueryToUrl()
})

function openCreateTeamDialog() {
  editingTeam.value = null
  showTeamFormDialog.value = true
}

function openEditTeamDialog(team: TeamDTO) {
  editingTeam.value = { ...team }
  showTeamFormDialog.value = true
}

function openApprovalDialog(team: TeamDTO) {
  selectedTeam.value = team
  approvalDialog.value = true
}

function confirmDeleteTeam(team: TeamDTO) {
  if (!team.id) return
  $q.dialog({
    title: t('team.manage.deleteConfirmTitle'),
    message: t('team.manage.deleteConfirmMessage', { name: team.name }),
    cancel: true,
    persistent: true,
    ok: { color: 'negative', label: t('common.delete') }
  }).onOk(async () => {
    try {
      await apiTeam.deleteTeam(team.id!)
      if (selectedTeamForDetails.value?.id === team.id) {
        selectedTeamForDetails.value = null
      }
      $q.notify({ type: 'positive', message: t('team.manage.teamDeleted') })
      await fetchTeams()
      if (typeof userStore.fetchTeams === 'function') {
        void userStore.fetchTeams().catch(() => undefined)
      }
    } catch (error: any) {
      $q.notify({
        type: 'negative',
        message: error?.response?.data?.message || t('team.manage.deleteFailed')
      })
    }
  })
}

function onMemberGridReady() {
  if (!selectedTeamForDetails.value) return
  void fetchTeamMembers()
}

async function fetchTeamMembers(params?: TeamMemberParams) {
  if (!selectedTeamForDetails.value?.id) return
  isLoadingMembers.value = true
  try {
    const requestParams: TeamMemberParams = { ...(params || {}) }
    requestParams.page = membersPageRequest.value.page
    requestParams.size = membersPageRequest.value.size

    if (membersPageRequest.value.sort) {
      const sortParts = membersPageRequest.value.sort.split(',')
      if (sortParts.length === 2) {
        requestParams.sort = `${sortParts[0]},${sortParts[1]}`
      }
    }

    const response = await apiTeam.getTeamMembers(selectedTeamForDetails.value.id, requestParams)
    const payload: any = response.data
    teamMembers.value = Array.isArray(payload) ? payload : (payload?.content ?? [])
    membersTotalCount.value = payload?.totalElements ?? teamMembers.value.length
  } catch (error) {
    console.error('Failed to fetch team members:', error)
    teamMembers.value = []
  } finally {
    isLoadingMembers.value = false
  }
}

function onMemberPageChange(pageRequest: PageDTO) {
  membersPageRequest.value = { ...membersPageRequest.value, ...pageRequest }
  void fetchTeamMembers()
}

function onTeamRegistered(team: TeamDTO) {
  void fetchTeams()
  if (typeof userStore.fetchTeams === 'function') {
    void userStore.fetchTeams().catch(() => undefined)
  }
  selectTeamForDetails(team)
}

function onTeamUpdated(updatedTeam: TeamDTO) {
  const index = teams.value.findIndex((item) => item.id === updatedTeam.id)
  if (index !== -1) {
    teams.value[index] = { ...teams.value[index], ...updatedTeam }
  }
  if (selectedTeamForDetails.value?.id === updatedTeam.id) {
    selectedTeamForDetails.value = { ...selectedTeamForDetails.value, ...updatedTeam }
  }
  if (typeof userStore.fetchTeams === 'function') {
    void userStore.fetchTeams().catch(() => undefined)
  }
}

function removeJoinRequest(teamId: number, requestId?: number) {
  const teamIndex = teams.value.findIndex((t) => t.id === teamId)
  if (teamIndex === -1 || !teams.value[teamIndex].joinRequests) return
  teams.value[teamIndex].joinRequests = teams.value[teamIndex].joinRequests!.filter(
    (r) => r.id !== requestId,
  )
  if (selectedTeam.value?.id === teamId) {
    selectedTeam.value = { ...teams.value[teamIndex] }
  }
}

function handleRequestApproved({ teamId, request }: { teamId: number; request: TeamDTO }) {
  removeJoinRequest(teamId, request.id)
  const teamIndex = teams.value.findIndex((item) => item.id === teamId)
  if (teamIndex !== -1) {
    teams.value[teamIndex].memberCount = (teams.value[teamIndex].memberCount ?? 0) + 1
  }
  if (selectedTeamForDetails.value?.id === teamId) {
    onMemberGridReady()
  }
}

function handleRequestRejected({ teamId, request }: { teamId: number; request: TeamDTO }) {
  removeJoinRequest(teamId, request.id)
}

async function generateAndCopyInviteLink(team: TeamDTO) {
  try {
    const response = await apiTeam.generateInviteLink({ teamId: team.id })
    const hash = response.data.invitationHash ?? team.invitationHash
    const inviteLink = `${window.location.origin}/workschd/team/join/${hash}`

    await navigator.clipboard.writeText(inviteLink)
    $q.notify({
      type: 'positive',
      message: t('team.manage.inviteLinkCopied'),
      timeout: 2000,
    })
  } catch {
    $q.notify({ type: 'negative', message: t('team.manage.inviteLinkFailed') })
  }
}

onMounted(async () => {
  if (typeof route?.query?.q === 'string') {
    searchQuery.value = route.query.q
  }
  await fetchTeams()
  const queryTeamId = Number(route?.query?.teamId)
  if (queryTeamId) {
    const target = teams.value.find((item) => item.id === queryTeamId)
    if (target) {
      const tabParam = typeof route?.query?.tab === 'string' && ['members', 'shop', 'accountWorkHour'].includes(route.query.tab)
        ? route.query.tab
        : 'members'
      selectTeamForDetails(target, tabParam)
      if (route?.query?.edit === 'true') {
        openEditTeamDialog(target)
      } else if (route?.query?.approve === 'true') {
        openApprovalDialog(target)
      }
    }
  }
})
</script>
