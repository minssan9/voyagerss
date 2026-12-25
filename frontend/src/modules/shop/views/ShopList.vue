<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { fetchProducts, type ShopProduct } from '../api/shop-api'
import { formatMoney, pickCurrency, pickText } from '../utils/shop-format'

const { t, locale } = useI18n()
const products = ref<ShopProduct[]>([])
const loading = ref(true)
const failed = ref(false)

onMounted(async () => {
  try {
    products.value = await fetchProducts()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
})

const cards = computed(() =>
  products.value.map((p) => {
    const active = p.variants.filter((v) => v.active)
    const cur = active.length ? pickCurrency(active[0].prices, locale.value) : ''
    const min = active.length ? Math.min(...active.map((v) => v.prices[cur] ?? Infinity)) : null
    return { p, image: p.images?.[0], from: min != null && isFinite(min) ? formatMoney(min, cur, locale.value) : null }
  }),
)
</script>

<template>
  <div class="shop">
    <div class="shop__container">
      <h1 class="shop__title">{{ t('shop.list.title') }}</h1>
      <p class="shop__lead">{{ t('shop.list.lead') }}</p>
      <q-inner-loading :showing="loading" />
      <p v-if="failed" class="shop__empty">{{ t('shop.error') }}</p>
      <p v-else-if="!loading && !cards.length" class="shop__empty">{{ t('shop.list.empty') }}</p>
      <div class="shop__grid">
        <router-link v-for="c in cards" :key="c.p.id" :to="{ name: 'shop-product', params: { slug: c.p.slug } }" class="shop-card">
          <div class="shop-card__image">
            <img v-if="c.image" :src="c.image" :alt="pickText(c.p.name, locale)" loading="lazy" />
          </div>
          <div class="shop-card__body">
            <h2 class="shop-card__name">{{ pickText(c.p.name, locale) }}</h2>
            <p class="shop-card__summary">{{ pickText(c.p.summary, locale) }}</p>
            <p v-if="c.from" class="shop-card__price">{{ t('shop.list.from', { price: c.from }) }}</p>
          </div>
        </router-link>
      </div>
    </div>
  </div>
</template>
