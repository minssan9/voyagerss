<template>
  <AdminPage :title="t('routes.userPermissions')" :subtitle="t('adminSubscriptions.subtitle')" test-id="admin-subscriptions">
    <div class="admin-config-grid q-mb-md">
      <q-select
        v-model="selectedId"
        :options="userOptions"
        emit-value
        map-options
        use-input
        input-debounce="0"
        outlined
        dense
        stack-label
        :label="t('adminSubscriptions.userLabel')"
        data-testid="admin-subscriptions-user"
        @filter="filterUsers"
        @update:model-value="lookup"
      />
    </div>
    <div v-if="userId" class="column q-gutter-lg q-mb-lg">
      <section>
        <h2 class="text-subtitle1">{{ t('adminSubscriptions.moduleSubscriptions') }}</h2>
        <div v-for="module in available" :key="module" class="row items-center q-gutter-md">
          <div class="col">{{ module }}</div>
          <q-toggle
            :aria-label="module"
            :model-value="modules.includes(module)"
            @update:model-value="(enabled) => setModule(module, enabled)"
          />
        </div>
      </section>
      <section>
        <h2 class="text-subtitle1">{{ t('adminSubscriptions.modulePermissions') }}</h2>
        <div v-for="permission in availablePermissions" :key="permission" class="row items-center q-gutter-md">
          <div class="col">{{ permission }}</div>
          <q-toggle
            :disable="permission === 'platform_subscription' || permission === 'platform_user_permission'"
            :aria-label="permission"
            :model-value="permissions.includes(permission)"
            @update:model-value="(enabled) => setPermission(permission, enabled)"
          />
        </div>
      </section>
    </div>
    <!-- Mobile Card List -->
    <div v-if="$q.screen.lt.md" class="workschd-mobile-list">
      <div
        v-for="user in users"
        :key="user.id"
        class="workschd-mobile-card workschd-mobile-card--interactive"
        :class="{ 'workschd-mobile-card--selected': selectedId === user.id }"
        @click="select(user.id)"
      >
        <div class="workschd-mobile-card__header">
          <div class="min-width-0">
            <h4 class="workschd-mobile-card__title">{{ user.email || user.id }}</h4>
            <p v-if="user.displayName" class="workschd-mobile-card__subtitle">{{ user.displayName }}</p>
          </div>
          <q-icon name="chevron_right" size="20px" color="grey-6" aria-hidden="true" />
        </div>
        <div class="workschd-mobile-card__meta">
          <span class="workschd-mobile-card__meta-item">
            <q-icon name="widgets" size="15px" />
            {{ user.modules?.join(', ') || '-' }}
          </span>
        </div>
      </div>
    </div>

    <q-card v-else flat bordered>
      <q-table
        :title="t('adminSubscriptions.tableTitle')"
        :rows="users"
        :columns="columns"
        row-key="id"
        flat
        dense
        :loading="loading"
        :pagination="{ rowsPerPage: 15 }"
        @row-click="(_, row) => select(row.id)"
      >
        <template #body-cell-modules="cell">
          <q-td :props="cell">{{ cell.value.join(', ') || '-' }}</q-td>
        </template>
      </q-table>
    </q-card>
  </AdminPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import service from '@/api/common/axios-voyagerss'
import { adminUsers, type AdminUser } from '@/api/system/api-admin'
import AdminPage from '@/views/admin/AdminPage.vue'

const $q = useQuasar()
const { t } = useI18n()
const route = useRoute()
const users = ref<AdminUser[]>([])
const userOptions = ref<{ label: string; value: string }[]>([])
const selectedId = ref<string | null>(null)
const loading = ref(false)
const userId = ref<string | null>(null)
const modules = ref<string[]>([])
const available = ref<string[]>([])
const permissions = ref<string[]>([])
const availablePermissions = ref<string[]>([])

const columns = computed(() => [
  { name: 'email', label: t('adminUsers.columns.email'), field: 'email', align: 'left' as const, sortable: true },
  { name: 'displayName', label: t('adminUsers.columns.displayName'), field: 'displayName', align: 'left' as const },
  { name: 'modules', label: t('adminUsers.columns.modules'), field: 'modules', align: 'left' as const },
])

function optionsFor(query = '') {
  const q = query.toLowerCase()
  return users.value
    .map((user) => ({ label: `${user.email ?? user.id}${user.displayName ? ` (${user.displayName})` : ''}`, value: user.id }))
    .filter((option) => option.label.toLowerCase().includes(q))
}

function filterUsers(query: string, update: (fn: () => void) => void) {
  update(() => { userOptions.value = optionsFor(query) })
}

function applyProfile(data: any) {
  userId.value = data.userId
  modules.value = data.modules ?? []
  available.value = data.available ?? []
  permissions.value = data.permissions ?? []
  availablePermissions.value = data.availablePermissions ?? []
  const row = users.value.find((user) => user.id === data.userId)
  if (row) row.modules = modules.value
}

function select(id: string) {
  userOptions.value = optionsFor()
  selectedId.value = id
  void lookup()
}

async function lookup() {
  if (!selectedId.value) return
  loading.value = true
  try {
    const res = await service.get('/rbac/user-permissions', { params: { userId: selectedId.value } })
    applyProfile(res.data.data)
    if (!userId.value) $q.notify({ type: 'warning', message: t('adminSubscriptions.accountNotFound') })
  } catch {
    $q.notify({ type: 'negative', message: t('adminSubscriptions.lookupFailed') })
  } finally {
    loading.value = false
  }
}

function confirmRemoval(label: string, action: () => Promise<void>) {
  $q.dialog({
    title: t('adminSubscriptions.revokeTitle'),
    message: t('adminSubscriptions.revokeConfirm', { label }),
    cancel: { flat: true, label: t('common.cancel') },
    ok: { color: 'negative', label: t('adminSubscriptions.revokeTitle') },
  }).onOk(action)
}

function setModule(module: string, enabled: boolean) {
  const run = async () => {
    if (!userId.value) return
    try {
      await service.put(`/rbac/subscriptions/${module}`, { userId: userId.value, enabled })
      await lookup()
    } catch {
      $q.notify({ type: 'negative', message: t('adminSubscriptions.subscriptionUpdateFailed') })
    }
  }
  if (enabled) void run()
  else confirmRemoval(module, run)
}

function setPermission(permission: string, enabled: boolean) {
  const run = async () => {
    if (!userId.value) return
    const next = enabled
      ? [...new Set([...permissions.value, permission])]
      : permissions.value.filter((code) => code !== permission)
    try {
      const res = await service.put('/rbac/user-permissions', { userId: userId.value, permissions: next })
      applyProfile(res.data.data)
    } catch {
      $q.notify({ type: 'negative', message: t('adminSubscriptions.permissionUpdateFailed') })
    }
  }
  if (enabled) void run()
  else confirmRemoval(permission, run)
}

onMounted(async () => {
  loading.value = true
  try {
    users.value = await adminUsers.list()
    userOptions.value = optionsFor()
  } catch {
    $q.notify({ type: 'negative', message: t('adminSubscriptions.usersLoadFailed') })
  } finally {
    loading.value = false
  }
  if (typeof route.query.userId === 'string') select(route.query.userId)
})
</script>
