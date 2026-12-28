<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { fetchProduct, type ShopProduct } from '../api/shop-api'
import { formatMoney, pickCurrency, pickText } from '../utils/shop-format'

const { t, locale } = useI18n()
const route = useRoute()
const product = ref<ShopProduct | null>(null)
const loading = ref(true)
const notFound = ref(false)
const variantId = ref<number | null>(null)
const imageIdx = ref(0)

watch(
  () => route.params.slug,
  async (slug) => {
    if (!slug) return
    loading.value = true
    notFound.value = false
    try {
      product.value = await fetchProduct(String(slug))
      variantId.value = product.value.variants[0]?.id ?? null
      imageIdx.value = 0
    } catch {
      product.value = null
      notFound.value = true
    } finally {
      loading.value = false
    }
  },
  { immediate: true },
)

const variant = computed(() => product.value?.variants.find((v) => v.id === variantId.value) ?? null)
const options = computed(() =>
  (product.value?.variants ?? []).map((v) => {
    const cur = pickCurrency(v.prices, locale.value)
    return { value: v.id, label: pickText(v.name, locale.value), price: formatMoney(v.prices[cur], cur, locale.value), kind: v.kind }
  }),
)
const price = computed(() => options.value.find((o) => o.value === variantId.value)?.price ?? '')
const soldOut = computed(() => variant.value?.kind === 'KIT' && (variant.value.stock ?? 0) <= 0)
const description = computed(() => pickText(product.value?.description, locale.value))
</script>

<template>
  <div class="shop">
    <div class="shop__container">
      <router-link :to="{ name: 'shop-list' }" class="shop__back">← {{ t('shop.product.back') }}</router-link>
      <q-inner-loading :showing="loading" />
      <p v-if="notFound" class="shop__empty">{{ t('shop.product.notFound') }}</p>

      <div v-if="product" class="shop-product">
        <div class="shop-product__gallery">
          <div class="shop-product__hero">
            <img v-if="product.images?.[imageIdx]" :src="product.images[imageIdx]" :alt="pickText(product.name, locale)" />
          </div>
          <div v-if="(product.images?.length ?? 0) > 1" class="shop-product__thumbs">
            <button
              v-for="(src, i) in product.images"
              :key="src"
              type="button"
              class="shop-product__thumb"
              :class="{ 'shop-product__thumb--active': i === imageIdx }"
              :aria-label="t('shop.product.image', { n: i + 1 })"
              @click="imageIdx = i"
            >
              <img :src="src" alt="" loading="lazy" />
            </button>
          </div>
        </div>

        <div class="shop-product__info">
          <h1 class="shop__title">{{ pickText(product.name, locale) }}</h1>
          <p class="shop__lead">{{ pickText(product.summary, locale) }}</p>
          <p class="shop-product__price">{{ price }}</p>

          <q-option-group v-model="variantId" type="radio" :options="options" class="shop-product__variants">
            <template #label="opt">
              <span class="shop-product__variant-label">{{ opt.label }}</span>
              <span class="shop-product__variant-price">{{ opt.price }}</span>
            </template>
          </q-option-group>

          <p v-if="variant?.kind === 'KIT'" class="shop-product__stock" :class="{ 'shop-product__stock--out': soldOut }">
            {{ soldOut ? t('shop.product.soldOut') : t('shop.product.inStock', { n: variant.stock }) }}
          </p>

          <!-- 결제는 다음 단계(PayVerse)에서 연결 -->
          <q-btn color="primary" unelevated disable :label="t('shop.product.buySoon')" class="shop-product__buy" />
        </div>
      </div>

      <template v-if="product">
        <section v-if="description" class="shop-section">
          <h2 class="shop-section__title">{{ t('shop.product.description') }}</h2>
          <p class="shop-section__text">{{ description }}</p>
        </section>

        <section v-if="product.specs?.length" class="shop-section">
          <h2 class="shop-section__title">{{ t('shop.product.specs') }}</h2>
          <dl class="shop-specs">
            <template v-for="s in product.specs" :key="s.key">
              <dt>{{ s.key }}</dt>
              <dd>{{ s.value }}</dd>
            </template>
          </dl>
        </section>

        <section v-if="product.bom?.length" class="shop-section">
          <h2 class="shop-section__title">{{ t('shop.product.bom') }}</h2>
          <table class="shop-table">
            <thead><tr><th>{{ t('shop.product.part') }}</th><th>{{ t('shop.product.qty') }}</th><th>{{ t('shop.product.spec') }}</th></tr></thead>
            <tbody><tr v-for="b in product.bom" :key="b.name"><td>{{ b.name }}</td><td>{{ b.qty }}</td><td>{{ b.spec }}</td></tr></tbody>
          </table>
        </section>

        <section v-if="product.files?.length" class="shop-section">
          <h2 class="shop-section__title">{{ t('shop.product.files') }}</h2>
          <table class="shop-table">
            <thead><tr><th>{{ t('shop.product.file') }}</th><th>{{ t('shop.product.format') }}</th><th>{{ t('shop.product.version') }}</th><th>{{ t('shop.product.license') }}</th></tr></thead>
            <tbody><tr v-for="f in product.files" :key="f.name"><td>{{ f.name }}</td><td>{{ f.format }}</td><td>{{ f.version }}</td><td>{{ f.license }}</td></tr></tbody>
          </table>
        </section>
      </template>
    </div>
  </div>
</template>
