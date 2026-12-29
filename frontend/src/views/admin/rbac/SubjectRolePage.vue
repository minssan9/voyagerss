<template>
  <div>
    <teleport v-if="docked" to="#workschd-page-toolbar">
      <q-select
        v-model="filterModule"
        :options="moduleOptions"
        :label="t('rbac.common.module')"
        outlined dense emit-value map-options
        @update:model-value="load"
      />
      <q-input
        v-model="filterSearch"
        :label="t('rbac.subjects.searchUser')"
        dense outlined clearable
        @keyup.enter="load"
      >
        <template #prepend><q-icon name="search" size="16px" /></template>
      </q-input>
      <q-btn flat dense round icon="refresh" @click="load" />
    </teleport>
    <teleport v-if="docked" to="#workschd-page-actions">
      <q-btn class="workschd-btn" unelevated no-caps dense icon="person_add" :label="t('rbac.subjects.assignRole')" @click="openAssignDialog" />
    </teleport>

    <!-- Mobile Card List -->
    <div v-if="$q.screen.lt.md" class="workschd-mobile-list">
      <div v-for="sr in subjectRoles" :key="sr.id" class="workschd-mobile-card">
        <div class="workschd-mobile-card__header">
          <div>
            <h4 class="workschd-mobile-card__title">{{ subjectRowLabel(sr.subjectDisplay, sr.subjectId) }}</h4>
            <p class="workschd-mobile-card__subtitle">{{ sr.role.name }} ({{ sr.role.code }})</p>
          </div>
          <q-chip dense size="sm" color="grey-3" text-color="grey-9">{{ sr.module }}</q-chip>
        </div>
        <div class="workschd-mobile-card__actions">
          <q-btn flat no-caps class="workschd-btn-tonal" icon="lock" :label="t('rbac.subjects.viewPermissions')" @click="viewPerms(sr)" />
          <div class="workschd-mobile-card__actions-end">
            <q-btn flat no-caps color="primary" icon="edit" :label="t('rbac.common.edit')" @click="openEditDialog(sr)" />
            <q-btn flat round color="negative" icon="delete" :aria-label="t('rbac.common.revoke')" @click="confirmRevoke(sr)" />
          </div>
        </div>
      </div>
    </div>

    <q-card v-else flat bordered>
      <q-table
        :rows="subjectRoles"
        :columns="columns"
        row-key="id"
        flat
        :loading="loading"
        :pagination="{ rowsPerPage: 25 }"
      >
        <template v-slot:body-cell-module="props">
          <q-td :props="props">
            <q-chip dense color="grey-3" text-color="grey-9">{{ props.row.module }}</q-chip>
          </q-td>
        </template>
        <template v-slot:body-cell-subject="props">
          <q-td :props="props">
            <div>{{ subjectRowLabel(props.row.subjectDisplay, props.row.subjectId) }}</div>
            <div v-if="props.row.subjectDisplay?.missing" class="text-caption text-grey-6">{{ props.row.subjectId }}</div>
          </q-td>
        </template>
        <template v-slot:body-cell-role="props">
          <q-td :props="props">
            <q-chip dense color="primary" text-color="white">{{ props.row.role.name }}</q-chip>
            <span class="text-caption text-grey-6 q-ml-xs">({{ props.row.role.code }})</span>
          </q-td>
        </template>
        <template v-slot:body-cell-viewPerms="props">
          <q-td :props="props">
            <q-btn flat dense no-caps color="primary" icon="lock" :label="t('rbac.subjects.viewPermissions')" @click="viewPerms(props.row)" />
          </q-td>
        </template>
        <template v-slot:body-cell-actions="props">
          <q-td :props="props">
            <q-btn flat dense round icon="edit" color="primary" :aria-label="t('rbac.common.edit')" @click="openEditDialog(props.row)">
              <q-tooltip>{{ t('rbac.common.edit') }}</q-tooltip>
            </q-btn>
            <q-btn flat dense round icon="delete" color="negative" @click="confirmRevoke(props.row)">
              <q-tooltip>{{ t('rbac.subjects.revokeTooltip') }}</q-tooltip>
            </q-btn>
          </q-td>
        </template>
      </q-table>
    </q-card>

    <!-- Assign Role Dialog -->
    <q-dialog v-model="assignDialog" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="dialog-card small">
        <q-card-section class="dialog-title">
          <div class="text-h6">{{ t('rbac.subjects.assignDialogTitle') }}</div>
          <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
        </q-card-section>
        <q-card-section class="dialog-content">
          <div class="dialog-form">
            <div class="dialog-section">
              <div class="dialog-section__header">
                <q-icon name="person" size="18px" color="primary" />
                <span class="dialog-section__title">{{ t('rbac.common.module') }} &amp; {{ t('rbac.subjects.user') }}</span>
              </div>
              <div class="dialog-section__body">
                <q-select
                  v-model="assignForm.module"
                  :options="moduleOptions"
                  :label="t('rbac.common.module') + ' *'"
                  outlined dense emit-value map-options
                  :disable="Boolean(editing)"
                />
                <q-select
                  v-model="assignForm.subjectUserId"
                  :options="userOptions"
                  :label="t('rbac.subjects.user') + ' *'"
                  outlined dense emit-value map-options
                  :disable="Boolean(editing)"
                  use-input
                  input-debounce="200"
                  fill-input
                  hide-selected
                  @filter="filterUserOptions"
                />
              </div>
            </div>

            <div class="dialog-section">
              <div class="dialog-section__header">
                <q-icon name="security" size="18px" color="primary" />
                <span class="dialog-section__title">{{ t('rbac.subjects.role') }}</span>
              </div>
              <div class="dialog-section__body">
                <q-select
                  v-model="assignForm.roleId"
                  :options="roleOptions"
                  :label="t('rbac.subjects.role')"
                  outlined dense emit-value map-options
                />
              </div>
            </div>
          </div>
        </q-card-section>
        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('rbac.common.cancel')" @click="assignDialog = false" />
          <q-btn unelevated no-caps color="primary" :label="t('rbac.common.assign')" :loading="saving" @click="assignRole" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-card v-if="viewingSubject" flat bordered class="q-mt-md">
      <q-card-section>
        <div class="row items-center justify-between">
          <div class="text-subtitle1">
            <q-icon name="lock" class="q-mr-xs" />
            {{ t('rbac.subjects.effectivePermissions', { module: viewingSubject.module, subject: viewingSubject.label }) }}
          </div>
          <q-btn flat round dense icon="close" @click="viewingSubject = null" />
        </div>
      </q-card-section>
      <q-card-section class="q-pt-none">
        <div class="row q-gutter-xs">
          <q-chip
            v-for="perm in subjectPermissions"
            :key="perm.id"
            dense
            :color="perm.type === 'PAGE' ? 'purple-1' : 'blue-1'"
            :text-color="perm.type === 'PAGE' ? 'purple-9' : 'blue-9'"
            :icon="perm.type === 'PAGE' ? 'web' : 'api'"
          >
            {{ perm.name }}
          </q-chip>
          <span v-if="subjectPermissions.length === 0" class="text-grey-6">{{ t('rbac.subjects.noPermissions') }}</span>
        </div>
      </q-card-section>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import apiRbac, { AdminIdentityUserRow, RbacRole, RbacSubjectRole, RbacPermission } from '@/modules/workschd/api/api-rbac'
import { useWorkschdHeaderDock } from '@/modules/workschd/composables/useWorkschdHeaderDock'
import { subjectRevokeLabel, subjectRowLabel } from '@/utils/subject-display'

const { t } = useI18n()
const docked = useWorkschdHeaderDock()
const $q = useQuasar()
const subjectRoles = ref<RbacSubjectRole[]>([])
const roles = ref<RbacRole[]>([])
const adminUsers = ref<AdminIdentityUserRow[]>([])
const loading = ref(false)
const saving = ref(false)
const assignDialog = ref(false)
const filterModule = ref<string>('workschd')
const filterSearch = ref('')
const viewingSubject = ref<{ module: string; subjectId: string; label: string } | null>(null)
const subjectPermissions = ref<RbacPermission[]>([])

const assignForm = ref({ module: 'workschd', subjectUserId: null as string | null, roleId: null as number | null })

const moduleOptions = ['workschd', 'aipr', 'aviation', 'vision', 'platform', 'ALL'].map((value) => ({ label: value, value }))

const roleOptions = computed(() =>
  roles.value.map((r) => ({ label: `${r.name} (${r.code})`, value: r.id }))
)

const userOptions = ref<{ label: string; value: string }[]>([])

function userOptionLabel(user: AdminIdentityUserRow): string {
  const name = user.displayName?.trim()
  const email = user.email?.trim()
  if (name && email) return `${name} (${email})`
  return name || email || user.userId
}

function rebuildUserOptions(filter = '') {
  const q = filter.trim().toLowerCase()
  const rows = q
    ? adminUsers.value.filter((user) => userOptionLabel(user).toLowerCase().includes(q))
    : adminUsers.value
  userOptions.value = rows.map((user) => ({ label: userOptionLabel(user), value: user.userId }))
}

function filterUserOptions(val: string, update: (fn: () => void) => void) {
  update(() => rebuildUserOptions(val))
}

const columns = computed(() => [
  { name: 'module', label: t('rbac.common.module'), field: 'module', align: 'center' as const, sortable: true },
  { name: 'subject', label: t('rbac.subjects.userColumn'), field: 'subject', align: 'left' as const, sortable: true },
  { name: 'role', label: t('rbac.subjects.role').replace(' *', ''), field: 'role', align: 'left' as const },
  { name: 'viewPerms', label: t('rbac.subjects.viewPermissions'), field: 'viewPerms', align: 'center' as const },
  { name: 'actions', label: '', field: 'actions', align: 'right' as const },
])

async function loadAdminUsers() {
  const res = await apiRbac.listAdminUsers()
  adminUsers.value = res.data.data ?? []
  rebuildUserOptions()
}

async function load() {
  loading.value = true
  try {
    const res = await apiRbac.listSubjectRoles({
      module: filterModule.value,
      search: filterSearch.value || undefined,
    })
    subjectRoles.value = res.data.data
  } finally {
    loading.value = false
  }
}

async function loadRoles() {
  const res = await apiRbac.listRoles()
  roles.value = res.data.data
}

const editing = ref<RbacSubjectRole | null>(null)

function openEditDialog(sr: RbacSubjectRole) {
  editing.value = sr
  rebuildUserOptions()
  if (!userOptions.value.some((o) => o.value === sr.subjectId)) {
    userOptions.value = [
      { label: subjectRowLabel(sr.subjectDisplay, sr.subjectId), value: sr.subjectId },
      ...userOptions.value,
    ]
  }
  assignForm.value = { module: sr.module, subjectUserId: sr.subjectId, roleId: sr.roleId }
  assignDialog.value = true
}

function openAssignDialog() {
  editing.value = null
  assignForm.value = { module: filterModule.value, subjectUserId: null, roleId: null }
  rebuildUserOptions()
  assignDialog.value = true
}

async function assignRole() {
  const subjectId = assignForm.value.subjectUserId
  if (!subjectId || !assignForm.value.roleId) return
  saving.value = true
  try {
    const currentRoles = await apiRbac.getSubjectRoles(assignForm.value.module, subjectId)
    const currentIds = currentRoles.data.data.map((sr: RbacSubjectRole) => sr.roleId)
    if (editing.value) {
      const replaced = currentIds.filter((id: number) => id !== editing.value?.roleId)
      await apiRbac.setSubjectRoles(assignForm.value.module, subjectId, [...new Set([...replaced, assignForm.value.roleId])])
    } else if (!currentIds.includes(assignForm.value.roleId)) {
      await apiRbac.setSubjectRoles(assignForm.value.module, subjectId, [
        ...currentIds,
        assignForm.value.roleId,
      ])
    }
    $q.notify({ type: 'positive', message: t('rbac.subjects.assigned') })
    assignDialog.value = false
    await load()
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e.response?.data?.message ?? t('rbac.subjects.error') })
  } finally {
    saving.value = false
  }
}

function confirmRevoke(sr: RbacSubjectRole) {
  const subject = subjectRevokeLabel(sr.subjectDisplay, sr.subjectId)
  $q.dialog({
    title: t('rbac.subjects.revokeTitle'),
    message: t('rbac.subjects.revokeMessage', { role: sr.role.name, module: sr.module, subject }),
    cancel: true,
    ok: { color: 'negative', label: t('rbac.common.revoke') },
  }).onOk(async () => {
    try {
      const currentRoles = await apiRbac.getSubjectRoles(sr.module, sr.subjectId)
      const remainingIds = currentRoles.data.data
        .map((r: RbacSubjectRole) => r.roleId)
        .filter((id: number) => id !== sr.roleId)
      await apiRbac.setSubjectRoles(sr.module, sr.subjectId, remainingIds)
      $q.notify({ type: 'positive', message: t('rbac.subjects.revoked') })
      await load()
      if (viewingSubject.value?.module === sr.module && viewingSubject.value?.subjectId === sr.subjectId) {
        await viewPerms(sr)
      }
    } catch (e: any) {
      $q.notify({ type: 'negative', message: e.response?.data?.message ?? t('rbac.subjects.revokeFailed') })
    }
  })
}

async function viewPerms(sr: RbacSubjectRole) {
  viewingSubject.value = {
    module: sr.module,
    subjectId: sr.subjectId,
    label: subjectRowLabel(sr.subjectDisplay, sr.subjectId),
  }
  const res = await apiRbac.getSubjectPermissions(sr.module, sr.subjectId)
  subjectPermissions.value = res.data.data
}

onMounted(async () => {
  await Promise.all([load(), loadRoles(), loadAdminUsers()])
})
</script>