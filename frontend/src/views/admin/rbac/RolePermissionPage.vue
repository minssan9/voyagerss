<template>
  <div class="row q-col-gutter-md">
    <!-- Left: Role list -->
    <div class="col-12 col-md-3">
      <q-card flat bordered>
        <q-card-section class="q-pb-xs">
          <div class="text-subtitle2">{{ t('rbac.rolePermissions.selectRole') }}</div>
        </q-card-section>
        <q-list dense>
          <q-item
            v-for="role in roles"
            :key="role.id"
            clickable
            :active="selectedRole?.id === role.id"
            active-class="bg-primary text-white"
            @click="selectRole(role)"
          >
            <q-item-section>
              <q-item-label>{{ role.name }}</q-item-label>
              <q-item-label caption :class="selectedRole?.id === role.id ? 'text-white' : ''">{{ role.code }}</q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-chip dense :color="selectedRole?.id === role.id ? 'white' : 'blue-2'"
                :text-color="selectedRole?.id === role.id ? 'primary' : 'blue-9'">
                {{ role._count?.rolePermissions ?? 0 }}
              </q-chip>
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </div>

    <!-- Right: Permission assignment -->
    <div class="col-12 col-md-9">
      <div v-if="!selectedRole" class="column items-center justify-center q-py-xl">
        <q-icon name="arrow_back" size="48px" color="grey-4" />
        <p class="text-grey-6 q-mt-sm">{{ t('rbac.rolePermissions.selectRoleHint') }}</p>
      </div>

      <div v-else>
        <div class="text-subtitle1 text-bold q-mb-sm">{{ selectedRole.name }} <span class="text-grey-6 text-body2">({{ selectedRole.code }})</span></div>
        <teleport v-if="docked" to="#workschd-page-actions">
          <q-btn class="workschd-btn" unelevated no-caps dense :label="t('rbac.common.save')" icon="save" :loading="saving" @click="save" />
        </teleport>
        <teleport v-if="docked" to="#workschd-page-toolbar">
          <q-input v-model="searchPerm" :label="t('rbac.rolePermissions.searchPermission')" dense outlined clearable>
            <template #prepend><q-icon name="search" size="16px" /></template>
          </q-input>
          <q-select
            v-model="filterType"
            :options="typeOptions"
            :label="t('rbac.common.type')"
            dense outlined clearable
            emit-value map-options
          />
          <q-select
            v-model="filterModule"
            :options="moduleOptions"
            :label="t('rbac.common.module')"
            dense outlined clearable
            emit-value map-options
          />
        </teleport>

        <!-- Mobile Checkbox Card List -->
        <div v-if="$q.screen.lt.md" class="workschd-mobile-list">
          <div v-for="perm in filteredPermissions" :key="perm.id" class="workschd-mobile-card">
            <div class="row items-start no-wrap q-gutter-sm">
              <q-checkbox v-model="selectedPermIds" :val="perm.id" />
              <div class="col min-width-0">
                <div class="workschd-mobile-card__title">{{ perm.name }}</div>
                <div class="workschd-mobile-card__subtitle">{{ perm.code }}</div>
                <div class="row q-gutter-xs q-mt-xs">
                  <q-chip dense size="sm" :color="perm.type === 'PAGE' ? 'purple-2' : 'blue-2'" :text-color="perm.type === 'PAGE' ? 'purple-9' : 'blue-9'">
                    {{ perm.type === 'PAGE' ? t('rbac.common.typePage') : t('rbac.common.typeApi') }}
                  </q-chip>
                  <q-chip dense size="sm" color="grey-3" text-color="grey-9">{{ perm.module }}</q-chip>
                </div>
              </div>
            </div>
          </div>
        </div>

        <q-card v-else flat bordered>
          <q-table
            :rows="filteredPermissions"
            :columns="permColumns"
            row-key="id"
            flat
            :loading="loadingPerms"
            :pagination="{ rowsPerPage: 30 }"
          >
            <template v-slot:body-cell-check="props">
              <q-td :props="props">
                <q-checkbox v-model="selectedPermIds" :val="props.row.id" dense />
              </q-td>
            </template>
            <template v-slot:body-cell-type="props">
              <q-td :props="props">
                <q-chip dense :color="props.row.type === 'PAGE' ? 'purple-2' : 'blue-2'"
                  :text-color="props.row.type === 'PAGE' ? 'purple-9' : 'blue-9'" size="sm">
                  {{ props.row.type === 'PAGE' ? t('rbac.common.typePage') : t('rbac.common.typeApi') }}
                </q-chip>
              </q-td>
            </template>
            <template v-slot:body-cell-module="props">
              <q-td :props="props">
                <q-chip dense color="grey-3" text-color="grey-9" size="sm">{{ props.row.module }}</q-chip>
              </q-td>
            </template>
          </q-table>
        </q-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import apiRbac, { RbacRole, RbacPermission } from '@/modules/workschd/api/api-rbac'
import { useWorkschdHeaderDock } from '@/modules/workschd/composables/useWorkschdHeaderDock'

const { t } = useI18n()
const docked = useWorkschdHeaderDock()
const $q = useQuasar()
const roles = ref<RbacRole[]>([])
const allPermissions = ref<RbacPermission[]>([])
const selectedRole = ref<RbacRole | null>(null)
const selectedPermIds = ref<number[]>([])
const loadingPerms = ref(false)
const saving = ref(false)
const searchPerm = ref('')
const filterType = ref<string | null>(null)
const filterModule = ref<string | null>(null)

const moduleOptions = ['workschd', 'aipr', 'aviation', 'vision', 'platform', 'ALL'].map((value) => ({ label: value, value }))

const typeOptions = computed(() => [
  { label: t('rbac.common.typePage'), value: 'PAGE' },
  { label: t('rbac.common.typeApi'), value: 'API' },
])

const permColumns = computed(() => [
  { name: 'check', label: '', field: 'check', align: 'center' as const, style: 'width: 40px' },
  { name: 'name', label: t('rbac.rolePermissions.permissionName'), field: 'name', align: 'left' as const, sortable: true },
  { name: 'code', label: t('rbac.common.code'), field: 'code', align: 'left' as const, sortable: true },
  { name: 'type', label: t('rbac.common.type'), field: 'type', align: 'center' as const },
  { name: 'module', label: t('rbac.common.module'), field: 'module', align: 'center' as const },
  { name: 'resource', label: t('rbac.common.resource'), field: 'resource', align: 'left' as const },
])

const filteredPermissions = computed(() => {
  let list = allPermissions.value
  if (filterType.value) list = list.filter((p) => p.type === filterType.value)
  if (filterModule.value) list = list.filter((p) => p.module === filterModule.value)
  if (searchPerm.value.trim()) {
    const q = searchPerm.value.toLowerCase()
    list = list.filter((p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q))
  }
  return list
})

async function loadRoles() {
  const res = await apiRbac.listRoles()
  roles.value = res.data.data
}

async function loadAllPermissions() {
  const res = await apiRbac.listPermissions()
  allPermissions.value = res.data.data
}

async function selectRole(role: RbacRole) {
  selectedRole.value = role
  loadingPerms.value = true
  try {
    const res = await apiRbac.getRolePermissions(role.id)
    selectedPermIds.value = res.data.data.map((rp: any) => rp.permission.id)
  } catch (e: any) {
    selectedPermIds.value = []
    selectedRole.value = null
    $q.notify({ type: 'negative', message: e.response?.data?.message ?? t('rbac.rolePermissions.loadFailed') })
  } finally {
    loadingPerms.value = false
  }
}

async function save() {
  if (!selectedRole.value) return
  saving.value = true
  try {
    await apiRbac.setRolePermissions(selectedRole.value.id, selectedPermIds.value)
    $q.notify({ type: 'positive', message: t('rbac.rolePermissions.saved') })
    await loadRoles()
    await selectRole(selectedRole.value)
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e.response?.data?.message ?? t('rbac.common.saveFailed') })
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadRoles(), loadAllPermissions()])
})
</script>
