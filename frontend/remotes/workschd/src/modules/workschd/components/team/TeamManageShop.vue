<template>
  <div class="team-shop" data-testid="team-shop-management">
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
      <div class="row items-center q-gutter-xs">
        <q-btn
          :label="t('team.shop.linkExisting')"
          color="secondary"
          outline
          no-caps
          icon="link"
          @click="openLinkDialog"
        />
        <q-btn
          :label="t('team.shop.addShop')"
          color="primary"
          unelevated
          no-caps
          icon="add_business"
          class="workschd-btn"
          @click="openAddShopDialog"
        />
        <q-btn
          flat
          round
          color="grey-7"
          icon="refresh"
          :aria-label="t('team.shop.refresh')"
          :loading="isLoading"
          @click="fetchShops"
        />
      </div>
    </div>

    <!-- Empty state -->
    <div v-if="!isLoading && filteredShops.length === 0" class="workschd-empty">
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

        <div class="workschd-mobile-card__actions">
          <q-btn
            flat
            no-caps
            class="workschd-btn-tonal"
            icon="edit"
            :label="t('team.shop.edit')"
            @click="openEditShopDialog(shop)"
          />
          <div class="workschd-mobile-card__actions-end">
            <q-btn
              v-if="shop.address || shop.name"
              flat
              round
              color="primary"
              icon="directions"
              :aria-label="t('task.map.kakao')"
              type="a"
              :href="buildKakaoMapUrl(shop.address || shop.name)"
              target="_blank"
              rel="noopener noreferrer"
            />
            <q-btn
              flat
              no-caps
              color="negative"
              icon="link_off"
              :label="t('team.shop.unlink')"
              @click="handleUnlink(shop)"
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
        :pagination="{ rowsPerPage: 10 }"
      >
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
              @click="openEditShopDialog(props.row)"
            />
            <q-btn
              v-if="props.row.address || props.row.name"
              flat
              dense
              round
              icon="directions"
              color="teal"
              :aria-label="t('task.map.kakao')"
              type="a"
              :href="buildKakaoMapUrl(props.row.address || props.row.name)"
              target="_blank"
              rel="noopener noreferrer"
            />
            <q-btn
              flat
              dense
              round
              icon="link_off"
              color="negative"
              :aria-label="t('team.shop.unlink')"
              @click="handleUnlink(props.row)"
            />
          </q-td>
        </template>
      </q-table>
    </q-card>

    <!-- Create / Edit Shop Dialog -->
    <ShopFormDialog
      v-model="showShopDialog"
      :mode="dialogMode"
      :shop="editingShop"
      :teams="allTeams"
      :default-team-ids="[props.teamId]"
      :is-submitting="isSubmitting"
      @submit="handleSubmit"
    />

    <!-- Link Existing Shop Dialog (N:N) -->
    <q-dialog v-model="showLinkDialog" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="dialog-card small">
        <q-card-section class="dialog-title">
          <div class="text-h6">{{ t('team.shop.linkExisting') }}</div>
          <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
        </q-card-section>

        <q-card-section class="dialog-content">
          <div class="dialog-section">
            <div class="dialog-section__header">
              <q-icon name="store" size="18px" color="primary" />
              <span class="dialog-section__title">{{ t('team.shop.selectShopToLink') }}</span>
            </div>
            <div class="dialog-section__body">
              <div v-if="unlinkedShopOptions.length === 0" class="text-caption text-grey-6">
                {{ t('team.shop.noAvailableShopsToLink') }}
              </div>
              <q-select
                v-else
                v-model="selectedShopIdsToLink"
                :options="unlinkedShopOptions"
                :label="t('team.shop.selectShopToLink')"
                outlined
                multiple
                use-chips
                emit-value
                map-options
              />
            </div>
          </div>
        </q-card-section>

        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('common.cancel')" color="grey-7" v-close-popup />
          <q-btn
            unelevated
            no-caps
            color="primary"
            :label="t('team.shop.linkConfirm')"
            :disable="selectedShopIdsToLink.length === 0"
            :loading="isLinking"
            @click="handleLinkShops"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, computed } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import apiTeamShop, { Shop as ApiShop } from '@/modules/workschd/api/api-team-shop'
import apiTeam, { TeamDTO } from '@/modules/workschd/api/api-team'
import ShopFormDialog from '@/modules/workschd/components/dialog/ShopFormDialog.vue'
import { buildKakaoMapUrl } from '@/modules/workschd/utils/map-links'

const props = defineProps<{
  teamId: number
}>()

const { t } = useI18n()
const $q = useQuasar()

const shops = ref<ApiShop[]>([])
const allShops = ref<ApiShop[]>([])
const allTeams = ref<TeamDTO[]>([])
const searchQuery = ref('')
const isLoading = ref(false)
const showShopDialog = ref(false)
const showLinkDialog = ref(false)
const isSubmitting = ref(false)
const isLinking = ref(false)
const dialogMode = ref<'add' | 'edit'>('add')
const editingShop = ref<ApiShop | null>(null)
const selectedShopIdsToLink = ref<number[]>([])

const filteredShops = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return shops.value
  return shops.value.filter((shop) =>
    (shop.name || '').toLowerCase().includes(q)
    || (shop.district || shop.region || '').toLowerCase().includes(q)
    || (shop.address || '').toLowerCase().includes(q)
    || (shop.phone || '').toLowerCase().includes(q)
  )
})

const unlinkedShopOptions = computed(() => {
  const linkedIds = new Set(shops.value.map((s) => s.id))
  return allShops.value
    .filter((s): s is ApiShop & { id: number } => Boolean(s.id) && !linkedIds.has(s.id))
    .map((s) => ({
      label: s.district ? `${s.name} (${s.district})` : s.name,
      value: s.id,
    }))
})

const shopColumns = computed(() => [
  { name: 'name', label: t('team.shop.grid.name'), field: 'name', align: 'left' as const, sortable: true },
  { name: 'district', label: t('team.shop.grid.district'), field: (row: ApiShop) => row.district || row.region || '-', align: 'left' as const },
  { name: 'address', label: t('team.shop.grid.address'), field: (row: ApiShop) => row.address || '-', align: 'left' as const },
  { name: 'phone', label: t('team.shop.grid.phone'), field: (row: ApiShop) => row.phone || '-', align: 'left' as const },
  { name: 'capacity', label: t('team.shop.capacity'), field: (row: ApiShop) => row.capacity ?? '-', align: 'center' as const },
  { name: 'status', label: t('team.shop.status'), field: 'status', align: 'center' as const },
  { name: 'actions', label: t('team.shop.grid.actions'), field: 'actions', align: 'right' as const },
])

async function fetchShops() {
  try {
    isLoading.value = true
    const response = await apiTeamShop.getShopsByTeamId(props.teamId)
    shops.value = Array.isArray(response.data) ? response.data : []
  } catch (error) {
    console.error('Failed to fetch shops', error)
    $q.notify({ type: 'negative', message: t('team.shop.fetchError') })
  } finally {
    isLoading.value = false
  }
}

async function fetchAuxiliaryData() {
  try {
    const [allShopsRes, teamsRes] = await Promise.all([
      typeof apiTeamShop.fetchShops === 'function' ? apiTeamShop.fetchShops() : Promise.resolve({ data: [] }),
      typeof apiTeam.getTeams === 'function' ? apiTeam.getTeams({ page: 0, size: 200 }) : Promise.resolve({ data: [] }),
    ])
    allShops.value = Array.isArray(allShopsRes.data) ? allShopsRes.data : []
    const tp = teamsRes.data as any
    allTeams.value = Array.isArray(tp) ? tp : (tp?.content ?? [])
  } catch {
    // Non-blocking auxiliary fetch
  }
}

function openAddShopDialog() {
  dialogMode.value = 'add'
  editingShop.value = null
  void fetchAuxiliaryData()
  showShopDialog.value = true
}

function openEditShopDialog(shop: ApiShop) {
  dialogMode.value = 'edit'
  editingShop.value = shop
  void fetchAuxiliaryData()
  showShopDialog.value = true
}

async function openLinkDialog() {
  selectedShopIdsToLink.value = []
  await fetchAuxiliaryData()
  showLinkDialog.value = true
}

async function handleLinkShops() {
  if (selectedShopIdsToLink.value.length === 0) return
  isLinking.value = true
  try {
    await Promise.all(
      selectedShopIdsToLink.value.map((shopId) => apiTeamShop.linkShopToTeam(props.teamId, shopId))
    )
    await fetchShops()
    showLinkDialog.value = false
    $q.notify({ type: 'positive', message: t('team.shop.linkedSuccess') })
  } catch (error: any) {
    $q.notify({
      type: 'negative',
      message: error?.response?.data?.message || t('team.shop.linkError'),
    })
  } finally {
    isLinking.value = false
  }
}

async function handleSubmit(payload: ApiShop) {
  try {
    isSubmitting.value = true
    if (dialogMode.value === 'add') {
      const teamIds = Array.from(new Set([...(payload.teamIds || []), props.teamId]))
      const response = await apiTeamShop.createShop(props.teamId, { ...payload, teamId: props.teamId, teamIds })
      shops.value.push(response.data)
      $q.notify({ type: 'positive', message: t('team.shop.shopAdded') })
    } else if (editingShop.value?.id) {
      const response = await apiTeamShop.updateShop(props.teamId, editingShop.value.id, payload)
      const index = shops.value.findIndex((s) => s.id === editingShop.value?.id)
      if (index !== -1) {
        const updated = response.data && typeof response.data === 'object'
          ? response.data
          : { ...shops.value[index], ...payload, id: editingShop.value.id }
        const stillLinked = !Array.isArray(updated.teamIds) || updated.teamIds.includes(props.teamId)
        if (stillLinked) shops.value[index] = updated
        else shops.value.splice(index, 1)
      }
      $q.notify({ type: 'positive', message: t('team.shop.shopUpdated') })
    }

    showShopDialog.value = false
  } catch (error: any) {
    $q.notify({
      type: 'negative',
      message: error?.response?.data?.message || (dialogMode.value === 'add' ? t('team.shop.addError') : t('team.shop.updateError'))
    })
  } finally {
    isSubmitting.value = false
  }
}

function handleUnlink(shop: ApiShop) {
  if (!shop.id) return
  $q.dialog({
    title: t('team.shop.confirmUnlink'),
    message: t('team.shop.unlinkMessage', { name: shop.name }),
    cancel: true,
    persistent: true,
    ok: { color: 'negative', label: t('team.shop.unlink') }
  }).onOk(async () => {
    try {
      await apiTeamShop.unlinkShopFromTeam(props.teamId, shop.id!)
      shops.value = shops.value.filter((s) => s.id !== shop.id)
      $q.notify({ type: 'positive', message: t('team.shop.unlinkedSuccess') })
    } catch (error: any) {
      $q.notify({
        type: 'negative',
        message: error?.response?.data?.message || t('team.shop.unlinkError')
      })
    }
  })
}

watch(() => props.teamId, () => {
  void fetchShops()
})

onMounted(() => {
  void fetchShops()
})
</script>
