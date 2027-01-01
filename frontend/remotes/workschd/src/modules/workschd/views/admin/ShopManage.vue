<template>
  <WorkschdPage
    :title="t('team.shop.managePageTitle')"
    :subtitle="t('team.shop.managePageSubtitle')"
    test-id="shop-manage-page"
  >
    <template #actions>
      <q-btn
        flat
        round
        dense
        color="grey-7"
        icon="refresh"
        :aria-label="t('team.shop.refresh')"
        :loading="isLoading"
        @click="fetchAll"
      />
      <q-btn
        class="workschd-btn"
        unelevated
        no-caps
        dense
        icon="add_business"
        :label="t('team.shop.addShop')"
        @click="openAddDialog"
      />
    </template>

    <q-pull-to-refresh :disable="!$q.screen.lt.md" @refresh="handlePullRefresh">
      <!-- Search & Team Filter Bar -->
      <div class="workschd-crud-bar">
        <q-input
          v-model="searchQuery"
          :placeholder="t('team.shop.searchPlaceholder')"
          outlined
          dense
          clearable
          class="workschd-crud-bar__search"
        >
          <template #prepend>
            <q-icon name="search" />
          </template>
        </q-input>

        <q-select
          v-model="selectedTeamFilter"
          :options="teamFilterOptions"
          :label="t('team.shop.filterByTeam')"
          outlined
          dense
          clearable
          emit-value
          map-options
          class="workschd-crud-bar__filter"
        />
      </div>

      <!-- Mobile Skeleton Loading -->
      <div v-if="isLoading && shops.length === 0 && $q.screen.lt.md" class="workschd-mobile-list">
        <div v-for="idx in 3" :key="idx" class="workschd-mobile-card">
          <q-skeleton type="text" width="55%" height="22px" />
          <q-skeleton type="text" width="40%" />
          <q-skeleton type="rect" height="40px" class="q-mt-sm" />
        </div>
      </div>

      <!-- Empty state -->
      <div v-else-if="!isLoading && filteredShops.length === 0" class="workschd-empty">
        <q-icon name="store" size="40px" />
        <div class="text-subtitle1 text-weight-medium">{{ t('team.shop.noShops') }}</div>
        <div class="text-caption">{{ t('team.shop.clickAddShop') }}</div>
      </div>

    <!-- Mobile Card List -->
    <div v-else-if="$q.screen.lt.md" class="workschd-mobile-list">
      <div v-for="shop in filteredShops" :key="shop.id" class="workschd-mobile-card">
        <div class="workschd-mobile-card__header">
          <div>
            <h4 class="workschd-mobile-card__title">{{ shop.name }}</h4>
            <p class="workschd-mobile-card__subtitle">{{ shop.district || shop.region || '-' }}</p>
          </div>
          <q-chip
            dense
            size="sm"
            :color="(shop.status || 'ACTIVE') === 'ACTIVE' ? 'positive' : 'grey'"
            text-color="white"
          >
            {{ (shop.status || 'ACTIVE') === 'ACTIVE' ? t('team.shop.statusActive') : t('team.shop.statusInactive') }}
          </q-chip>
        </div>

        <div class="workschd-mobile-card__meta">
          <span v-if="shop.address" class="workschd-mobile-card__meta-item">
            <q-icon name="place" size="16px" />
            {{ shop.address }}
          </span>
          <span v-if="shop.phone" class="workschd-mobile-card__meta-item">
            <q-icon name="phone" size="16px" />
            {{ shop.phone }}
          </span>
          <span v-if="shop.capacity" class="workschd-mobile-card__meta-item">
            <q-icon name="group" size="16px" />
            {{ t('team.shop.capacity') }}: {{ shop.capacity }}
          </span>
        </div>

        <div class="row q-gutter-xs q-mt-xs">
          <q-chip
            v-for="team in resolveShopTeams(shop)"
            :key="team.id"
            dense
            size="sm"
            outline
            color="primary"
            icon="groups"
          >
            {{ team.name }}
          </q-chip>
          <span v-if="resolveShopTeams(shop).length === 0" class="text-caption text-grey-6">
            {{ t('team.shop.noLinkedTeams') }}
          </span>
        </div>

        <div class="workschd-mobile-card__actions">
          <q-btn
            flat
            no-caps
            class="workschd-btn-tonal"
            icon="edit"
            :label="t('team.shop.edit')"
            @click="openEditDialog(shop)"
          />
          <div class="workschd-mobile-card__actions-end">
            <q-btn
              flat
              no-caps
              color="negative"
              icon="delete"
              :label="t('team.shop.delete')"
              @click="confirmDelete(shop)"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Desktop Table -->
    <q-card v-else flat bordered>
      <q-table
        :rows="filteredShops"
        :columns="shopColumns"
        row-key="id"
        flat
        :loading="isLoading"
        :pagination="{ rowsPerPage: 15 }"
      >
        <template #body-cell-teams="props">
          <q-td :props="props">
            <div class="row q-gutter-xs">
              <q-chip
                v-for="team in resolveShopTeams(props.row)"
                :key="team.id"
                dense
                size="sm"
                outline
                color="primary"
              >
                {{ team.name }}
              </q-chip>
              <span v-if="resolveShopTeams(props.row).length === 0" class="text-grey-6">-</span>
            </div>
          </q-td>
        </template>

        <template #body-cell-status="props">
          <q-td :props="props">
            <q-chip
              dense
              size="sm"
              :color="(props.row.status || 'ACTIVE') === 'ACTIVE' ? 'positive' : 'grey'"
              text-color="white"
            >
              {{ (props.row.status || 'ACTIVE') === 'ACTIVE' ? t('team.shop.statusActive') : t('team.shop.statusInactive') }}
            </q-chip>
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
              :aria-label="t('team.shop.edit')"
              @click="openEditDialog(props.row)"
            />
            <q-btn
              flat
              dense
              round
              icon="delete"
              color="negative"
              :aria-label="t('team.shop.delete')"
              @click="confirmDelete(props.row)"
            />
          </q-td>
        </template>
      </q-table>
    </q-card>
    </q-pull-to-refresh>

    <!-- Mobile Quick Create FAB -->
    <div v-if="$q.screen.lt.md" class="workschd-mobile-fab">
      <q-btn
        fab
        color="primary"
        icon="add_business"
        :aria-label="t('team.shop.addShop')"
        @click="openAddDialog"
      />
    </div>

    <ShopFormDialog
      v-model="showDialog"
      :mode="dialogMode"
      :shop="editingShop"
      :teams="teams"
      :is-submitting="isSubmitting"
      @submit="handleSubmit"
    />
  </WorkschdPage>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import WorkschdPage from '@/modules/workschd/components/WorkschdPage.vue'
import ShopFormDialog from '@/modules/workschd/components/dialog/ShopFormDialog.vue'
import apiTeamShop, { Shop } from '@/modules/workschd/api/api-team-shop'
import apiTeam, { TeamDTO } from '@/modules/workschd/api/api-team'

const { t } = useI18n()
const $q = useQuasar()

const shops = ref<Shop[]>([])
const teams = ref<TeamDTO[]>([])
const searchQuery = ref('')
const selectedTeamFilter = ref<number | null>(null)
const isLoading = ref(false)
const showDialog = ref(false)
const dialogMode = ref<'add' | 'edit'>('add')
const editingShop = ref<Shop | null>(null)
const isSubmitting = ref(false)

const teamFilterOptions = computed(() =>
  teams.value
    .filter((team): team is TeamDTO & { id: number } => Boolean(team.id))
    .map((team) => ({ label: team.name, value: team.id }))
)

function resolveShopTeams(shop: Shop): Array<{ id: number; name: string }> {
  if (Array.isArray(shop.teams) && shop.teams.length > 0) return shop.teams
  const ids = Array.isArray(shop.teamIds) ? shop.teamIds : (shop.teamId ? [shop.teamId] : [])
  return ids.map((id) => ({
    id,
    name: teams.value.find((tm) => tm.id === id)?.name || `#${id}`,
  }))
}

const filteredShops = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return shops.value.filter((shop) => {
    if (selectedTeamFilter.value) {
      const ids = Array.isArray(shop.teamIds) ? shop.teamIds : (shop.teamId ? [shop.teamId] : [])
      if (!ids.includes(selectedTeamFilter.value)) return false
    }
    if (!q) return true
    const teamNames = resolveShopTeams(shop).map((tm) => tm.name.toLowerCase()).join(' ')
    return (shop.name || '').toLowerCase().includes(q)
      || (shop.district || shop.region || '').toLowerCase().includes(q)
      || (shop.address || '').toLowerCase().includes(q)
      || (shop.phone || '').toLowerCase().includes(q)
      || teamNames.includes(q)
  })
})

const shopColumns = computed(() => [
  { name: 'name', label: t('team.shop.grid.name'), field: 'name', align: 'left' as const, sortable: true },
  { name: 'district', label: t('team.shop.grid.district'), field: (row: Shop) => row.district || row.region || '-', align: 'left' as const },
  { name: 'address', label: t('team.shop.grid.address'), field: (row: Shop) => row.address || '-', align: 'left' as const },
  { name: 'phone', label: t('team.shop.grid.phone'), field: (row: Shop) => row.phone || '-', align: 'left' as const },
  { name: 'teams', label: t('team.shop.linkedTeams'), field: 'teams', align: 'left' as const },
  { name: 'capacity', label: t('team.shop.capacity'), field: (row: Shop) => row.capacity ?? '-', align: 'center' as const },
  { name: 'status', label: t('team.shop.status'), field: 'status', align: 'center' as const },
  { name: 'actions', label: t('team.shop.grid.actions'), field: 'actions', align: 'right' as const },
])

async function fetchAll() {
  isLoading.value = true
  try {
    const [shopsRes, teamsRes] = await Promise.all([
      apiTeamShop.fetchShops(),
      apiTeam.getTeams({ page: 0, size: 200 }).catch(() => ({ data: [] as any })),
    ])
    shops.value = Array.isArray(shopsRes.data) ? shopsRes.data : []
    const teamPayload = teamsRes.data as any
    teams.value = Array.isArray(teamPayload) ? teamPayload : (teamPayload?.content ?? [])
  } catch (error) {
    console.error('Failed to fetch shops', error)
    $q.notify({ type: 'negative', message: t('team.shop.fetchError') })
  } finally {
    isLoading.value = false
  }
}

function openAddDialog() {
  dialogMode.value = 'add'
  editingShop.value = null
  showDialog.value = true
}

function openEditDialog(shop: Shop) {
  dialogMode.value = 'edit'
  editingShop.value = shop
  showDialog.value = true
}

async function handleSubmit(payload: Shop) {
  isSubmitting.value = true
  try {
    if (dialogMode.value === 'add') {
      const response = await apiTeamShop.createGlobalShop(payload)
      shops.value.unshift(response.data)
      $q.notify({ type: 'positive', message: t('team.shop.shopAdded') })
    } else if (editingShop.value?.id) {
      const response = await apiTeamShop.updateGlobalShop(editingShop.value.id, payload)
      const idx = shops.value.findIndex((s) => s.id === editingShop.value?.id)
      if (idx !== -1) shops.value[idx] = response.data
      $q.notify({ type: 'positive', message: t('team.shop.shopUpdated') })
    }
    showDialog.value = false
  } catch (error: any) {
    $q.notify({
      type: 'negative',
      message: error?.response?.data?.message || (dialogMode.value === 'add' ? t('team.shop.addError') : t('team.shop.updateError')),
    })
  } finally {
    isSubmitting.value = false
  }
}

async function handlePullRefresh(done: () => void) {
  try {
    await fetchAll()
  } finally {
    done()
  }
}

function confirmDelete(shop: Shop) {
  if (!shop.id) return
  $q.dialog({
    title: t('team.shop.confirmDelete'),
    message: t('team.shop.deleteMessage'),
    cancel: true,
    persistent: true,
    ok: { color: 'negative', label: t('team.shop.delete') },
  }).onOk(async () => {
    try {
      await apiTeamShop.deleteGlobalShop(shop.id!)
      shops.value = shops.value.filter((s) => s.id !== shop.id)
      $q.notify({ type: 'positive', message: t('team.shop.shopDeleted') })
    } catch (error: any) {
      const status = error?.response?.status
      if (status === 400) {
        $q.dialog({
          title: t('team.shop.archiveInsteadTitle'),
          message: t('team.shop.archiveInsteadMessage'),
          cancel: true,
          persistent: true,
          ok: { color: 'warning', label: t('team.shop.archiveAction') },
        }).onOk(async () => {
          try {
            await apiTeamShop.deleteGlobalShop(shop.id!, { soft: true })
            const idx = shops.value.findIndex((s) => s.id === shop.id)
            if (idx !== -1) {
              shops.value[idx] = { ...shops.value[idx], status: 'INACTIVE' }
            }
            $q.notify({ type: 'positive', message: t('team.shop.shopArchived') })
          } catch (archiveErr: any) {
            $q.notify({
              type: 'negative',
              message: archiveErr?.response?.data?.message || t('team.shop.deleteError'),
            })
          }
        })
        return
      }
      $q.notify({
        type: 'negative',
        message: error?.response?.data?.message || t('team.shop.deleteError'),
      })
    }
  })
}

onMounted(() => {
  void fetchAll()
})
</script>
