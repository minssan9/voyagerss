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
              icon="delete"
              :label="t('team.shop.delete')"
              @click="handleDelete(shop)"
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
              icon="delete"
              color="negative"
              :aria-label="t('team.shop.delete')"
              @click="handleDelete(props.row)"
            />
          </q-td>
        </template>
      </q-table>
    </q-card>

    <!-- Shop Create/Edit Dialog -->
    <q-dialog v-model="showShopDialog" :maximized="$q.screen.lt.sm" persistent>
      <q-card class="dialog-card small">
        <q-card-section class="dialog-title">
          <div class="text-h6">
            {{ dialogMode === 'add' ? t('team.shop.addShop') : t('team.shop.editShop') }}
          </div>
          <q-btn icon="close" flat round dense :aria-label="t('common.close')" v-close-popup />
        </q-card-section>

        <q-card-section class="dialog-content">
          <q-form id="shop-crud-form" @submit.prevent="handleSubmit" class="q-gutter-y-md">
            <q-input
              v-model="shopForm.name"
              :label="`${t('team.shop.shopName')} *`"
              outlined
              :rules="[val => !!val?.trim() || t('validation.required')]"
            />
            <q-input
              v-model="shopForm.district"
              :label="t('team.shop.district')"
              outlined
            />
            <q-input
              v-model="shopForm.address"
              :label="t('team.shop.address')"
              outlined
            />
            <q-input
              v-model="shopForm.phone"
              :label="t('team.shop.phone')"
              type="tel"
              outlined
            />
            <div class="row q-col-gutter-sm">
              <div class="col-6">
                <q-input
                  v-model.number="shopForm.capacity"
                  :label="t('team.shop.capacity')"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  outlined
                />
              </div>
              <div class="col-6">
                <q-select
                  v-model="shopForm.status"
                  :options="statusOptions"
                  :label="t('team.shop.status')"
                  outlined
                  emit-value
                  map-options
                />
              </div>
            </div>
          </q-form>
        </q-card-section>

        <q-card-actions class="dialog-actions">
          <q-btn flat no-caps :label="t('common.cancel')" color="grey-7" v-close-popup />
          <q-btn
            type="submit"
            form="shop-crud-form"
            unelevated
            no-caps
            color="primary"
            :label="dialogMode === 'add' ? t('common.submit') : t('common.save')"
            :loading="isSubmitting"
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
import { buildKakaoMapUrl } from '@/modules/workschd/utils/map-links'

const props = defineProps<{
  teamId: number
}>()

const { t } = useI18n()
const $q = useQuasar()

const shops = ref<ApiShop[]>([])
const searchQuery = ref('')
const isLoading = ref(false)
const showShopDialog = ref(false)
const isSubmitting = ref(false)
const dialogMode = ref<'add' | 'edit'>('add')
const editingShopId = ref<number | null>(null)

const shopForm = ref<ApiShop>({
  name: '',
  district: '',
  address: '',
  phone: '',
  capacity: null,
  status: 'ACTIVE',
  teamId: props.teamId,
})

const statusOptions = computed(() => [
  { label: t('team.shop.statusActive'), value: 'ACTIVE' },
  { label: t('team.shop.statusInactive'), value: 'INACTIVE' },
])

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

function openAddShopDialog() {
  dialogMode.value = 'add'
  editingShopId.value = null
  shopForm.value = {
    name: '',
    district: '',
    address: '',
    phone: '',
    capacity: null,
    status: 'ACTIVE',
    teamId: props.teamId,
  }
  showShopDialog.value = true
}

function openEditShopDialog(shop: ApiShop) {
  dialogMode.value = 'edit'
  editingShopId.value = shop.id ?? null
  shopForm.value = {
    name: shop.name || '',
    district: shop.district || shop.region || '',
    address: shop.address || '',
    phone: shop.phone || '',
    capacity: shop.capacity ?? null,
    status: shop.status || 'ACTIVE',
    teamId: props.teamId,
  }
  showShopDialog.value = true
}

async function handleSubmit() {
  if (!shopForm.value.name?.trim()) return
  try {
    isSubmitting.value = true
    const payload: ApiShop = {
      ...shopForm.value,
      name: shopForm.value.name.trim(),
      teamId: props.teamId,
    }

    if (dialogMode.value === 'add') {
      const response = await apiTeamShop.createShop(props.teamId, payload)
      shops.value.push(response.data)
      $q.notify({ type: 'positive', message: t('team.shop.shopAdded') })
    } else if (editingShopId.value !== null) {
      const response = await apiTeamShop.updateShop(props.teamId, editingShopId.value, payload)
      const index = shops.value.findIndex((s) => s.id === editingShopId.value)
      if (index !== -1) {
        shops.value[index] = response.data && typeof response.data === 'object'
          ? response.data
          : { ...shops.value[index], ...payload, id: editingShopId.value }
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

function handleDelete(shopOrId: ApiShop | number) {
  const id = typeof shopOrId === 'number' ? shopOrId : shopOrId.id!
  $q.dialog({
    title: t('team.shop.confirmDelete'),
    message: t('team.shop.deleteMessage'),
    cancel: true,
    persistent: true,
    ok: { color: 'negative', label: t('team.shop.delete') }
  }).onOk(async () => {
    try {
      await apiTeamShop.deleteShop(props.teamId, id)
      shops.value = shops.value.filter((shop) => shop.id !== id)
      $q.notify({ type: 'positive', message: t('team.shop.shopDeleted') })
    } catch (error: any) {
      const msg = error?.response?.data?.message || t('team.shop.deleteError')
      if (error?.response?.status === 400) {
        $q.dialog({
          title: t('team.shop.archiveInsteadTitle'),
          message: `${msg}\n${t('team.shop.archiveInsteadMessage')}`,
          cancel: true,
          ok: { color: 'warning', label: t('team.shop.archiveAction') }
        }).onOk(async () => {
          try {
            await apiTeamShop.deleteShop(props.teamId, id, { soft: true })
            const target = shops.value.find((s) => s.id === id)
            if (target) target.status = 'INACTIVE'
            $q.notify({ type: 'positive', message: t('team.shop.shopArchived') })
          } catch {
            $q.notify({ type: 'negative', message: t('team.shop.deleteError') })
          }
        })
      } else {
        $q.notify({ type: 'negative', message: msg })
      }
    }
  })
}

watch(() => props.teamId, (newVal) => {
  shopForm.value.teamId = newVal
  void fetchShops()
})

onMounted(() => {
  void fetchShops()
})
</script>
