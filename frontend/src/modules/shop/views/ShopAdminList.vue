<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { adminFetchProducts, type ShopProduct } from '../api/shop-api'
import { formatMoney, pickCurrency, pickText } from '../utils/shop-format'

const { t, locale } = useI18n()
const rows = ref<ShopProduct[]>([])
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    rows.value = await adminFetchProducts()
  } finally {
    loading.value = false
  }
}
onMounted(load)

const columns = [
  { name: 'name', label: t('shop.admin.col.name'), field: (r: ShopProduct) => pickText(r.name, locale.value), align: 'left' as const },
  { name: 'slug', label: 'slug', field: 'slug', align: 'left' as const },
  { name: 'status', label: t('shop.admin.col.status'), field: 'status', align: 'left' as const },
  { name: 'variants', label: t('shop.admin.col.variants'), field: 'variants', align: 'left' as const },
]

function variantSummary(p: ShopProduct) {
  return p.variants.map((v) => `${v.sku} ${formatMoney(v.prices[pickCurrency(v.prices, locale.value)], pickCurrency(v.prices, locale.value), locale.value)}${v.kind === 'KIT' ? ` · ${v.stock ?? 0}` : ''}${v.active ? '' : ' (off)'}`).join(', ')
}
const statusColor = (s: string) => (s === 'PUBLISHED' ? 'positive' : s === 'DRAFT' ? 'grey' : 'negative')
</script>

<template>
  <q-page padding>
    <div class="row items-center justify-between q-mb-lg">
      <h4 class="q-my-none">{{ t('shop.admin.title') }}</h4>
      <q-btn color="primary" icon="add" :label="t('shop.admin.new')" :to="{ name: 'shop-admin-new' }" />
    </div>
    <q-table :rows="rows" :columns="columns" row-key="id" flat bordered :loading="loading" :pagination="{ rowsPerPage: 20 }">
      <template #body-cell-name="props">
        <q-td :props="props"><router-link :to="{ name: 'shop-admin-edit', params: { id: props.row.id } }">{{ props.value || props.row.slug }}</router-link></q-td>
      </template>
      <template #body-cell-status="props">
        <q-td :props="props"><q-badge :color="statusColor(props.row.status)" :label="props.row.status" /></q-td>
      </template>
      <template #body-cell-variants="props">
        <q-td :props="props">{{ variantSummary(props.row) }}</q-td>
      </template>
    </q-table>
  </q-page>
</template>
