<template>
  <div class="team-members">
    <div class="workschd-crud-bar">
      <q-input
        v-model="searchQuery"
        :placeholder="t('team.member.searchPlaceholder')"
        outlined
        dense
        clearable
        class="workschd-crud-bar__search"
      >
        <template #prepend>
          <q-icon name="search" />
        </template>
      </q-input>
      <q-btn
        flat
        dense
        no-caps
        icon="refresh"
        :label="t('team.manage.refreshTeams')"
        :loading="loading"
        @click="$emit('grid-ready')"
      />
    </div>

    <div v-if="!loading && filteredMembers.length === 0" class="workschd-empty">
      <q-icon name="person_off" size="36px" />
      <div>{{ t('team.member.empty') }}</div>
    </div>

    <!-- Mobile Card Layout -->
    <div v-else-if="$q.screen.lt.md" class="workschd-mobile-list">
      <div
        v-for="member in filteredMembers"
        :key="member.id"
        class="workschd-mobile-card workschd-mobile-card--interactive"
        @click="openMemberDialog(member)"
      >
        <div class="workschd-mobile-card__header">
          <div>
            <h4 class="workschd-mobile-card__title">{{ member.name }}</h4>
            <p class="workschd-mobile-card__subtitle">{{ member.email || '-' }}</p>
          </div>
          <q-chip
            dense
            size="sm"
            :color="member.role === 'LEADER' ? 'primary' : 'grey-4'"
            :text-color="member.role === 'LEADER' ? 'white' : 'grey-9'"
          >
            {{ member.role }}
          </q-chip>
        </div>
        <div class="workschd-mobile-card__meta">
          <span class="workschd-mobile-card__meta-item">
            <q-icon name="event" size="16px" />
            {{ t('team.member.joinedAt') }}: {{ member.joinedAt }}
          </span>
        </div>
      </div>
    </div>

    <!-- Desktop Table Layout -->
    <q-card v-else flat bordered>
      <q-table
        :rows="filteredMembers"
        :columns="memberColumns"
        row-key="id"
        flat
        :loading="loading"
        hide-pagination
        :rows-per-page-options="[0]"
        @row-click="(_, row) => openMemberDialog(row)"
      >
        <template #body-cell-role="props">
          <q-td :props="props">
            <q-chip
              dense
              size="sm"
              :color="props.row.role === 'LEADER' ? 'primary' : 'grey-4'"
              :text-color="props.row.role === 'LEADER' ? 'white' : 'grey-9'"
            >
              {{ props.row.role }}
            </q-chip>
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
      @page-change="$emit('page-change', $event)"
    />

    <MemberDialog
      v-if="selectedMember"
      v-model="isDialogOpen"
      :member="selectedMember"
      @update:modelValue="val => { isDialogOpen = val; if (!val) selectedMember = null }"
    >
      <q-toggle
        v-if="canSetManager"
        :model-value="Boolean(selectedMember.isManager)"
        :label="t('team.member.manager')"
        :disable="saving"
        @update:model-value="setManager"
      />
    </MemberDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useQuasar, date } from 'quasar'
import { useI18n } from 'vue-i18n'
import apiTeam from '@/modules/workschd/api/api-team'
import { useUserStore } from '@/stores/common/store_user'
import Pagination from '@/components/common/Pagination.vue'
import MemberDialog from '@/components/dialog/MemberDialog.vue'

interface NormalizedMember {
  id: number
  accountId: number
  name: string
  email: string
  role: string
  team: string
  joinedAt: string
  status: string
  isManager: boolean
  avatarUrl?: string
}

const $q = useQuasar()
const { t } = useI18n()
const userStore = useUserStore()
const saving = ref(false)
const canSetManager = computed(() =>
  Boolean(userStore.rbacProfile?.isSuperAdmin || userStore.user.accountRoles?.some((r) => r.roleType === 'ADMIN')),
)
const props = defineProps<{
  teamId: number
  teamName?: string
  members: any[]
  totalCount: number
  pageRequest: { page: number; size: number; sort?: string }
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'grid-ready'): void
  (e: 'page-change', pageRequest: { page: number; size: number }): void
  (e: 'changed'): void
}>()

const searchQuery = ref('')
const isDialogOpen = ref(false)
const selectedMember = ref<NormalizedMember | null>(null)

const normalizedMembers = computed<NormalizedMember[]>(() =>
  (props.members || []).map((m) => ({
    id: m.id ?? m.accountId,
    accountId: m.accountId ?? m.id,
    name: m.username || m.name || `#${m.accountId ?? m.id}`,
    email: m.email || '',
    role: m.role || 'MEMBER',
    team: props.teamName || `#${props.teamId}`,
    joinedAt: m.joinedAt || m.joinDate ? date.formatDate(m.joinedAt || m.joinDate, 'YYYY-MM-DD') : '-',
    status: (m.status || 'active').toLowerCase(),
    isManager: Boolean(m.isManager),
    avatarUrl: m.profileImageUrl || m.avatarUrl
  }))
)

const filteredMembers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return normalizedMembers.value
  return normalizedMembers.value.filter((m) =>
    m.name.toLowerCase().includes(q)
    || m.email.toLowerCase().includes(q)
    || m.role.toLowerCase().includes(q)
  )
})

const memberColumns = computed(() => [
  { name: 'name', label: t('rbac.common.name'), field: 'name', align: 'left' as const, sortable: true },
  { name: 'email', label: t('team.member.email'), field: 'email', align: 'left' as const, sortable: true },
  { name: 'role', label: t('team.member.role'), field: 'role', align: 'center' as const, sortable: true },
  { name: 'joinedAt', label: t('team.member.joinedAt'), field: 'joinedAt', align: 'left' as const, sortable: true },
])

function openMemberDialog(member: NormalizedMember) {
  selectedMember.value = member
  isDialogOpen.value = true
}

async function setManager(enabled: boolean) {
  if (!selectedMember.value) return
  saving.value = true
  try {
    await apiTeam.setManager(props.teamId, selectedMember.value.accountId, enabled)
    selectedMember.value = { ...selectedMember.value, isManager: enabled }
    emit('changed')
    $q.notify({ type: 'positive', message: t('team.member.managerSaved') })
  } catch (err: any) {
    $q.notify({ type: 'negative', message: err?.response?.data?.message || t('team.member.managerFailed') })
  } finally {
    saving.value = false
  }
}
</script>
