<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { adminCreateProduct, adminFetchProduct, adminUpdateProduct, type ProductStatus, type ShopProduct, type ShopProductInput, type VariantKind } from '../api/shop-api'
import { formatLines, parseLines, toMinor } from '../utils/shop-format'

const LOCALES = ['en', 'ko', 'ja'] as const
type Texts = Record<(typeof LOCALES)[number], string>
const blank = (): Texts => ({ en: '', ko: '', ja: '' })
const fromMap = (m?: Record<string, string> | null): Texts => ({ ...blank(), ...(m ?? {}) })
const toMap = (t: Texts) => Object.fromEntries(Object.entries(t).filter(([, v]) => v.trim()))

interface VariantForm {
  id?: number
  sku: string
  kind: VariantKind
  name: Texts
  usd: number | null
  krw: number | null
  otherPrices: Record<string, number>
  stock: number | null
  weightG: number | null
  active: boolean
}

const { t } = useI18n()
const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const id = computed(() => (route.params.id ? Number(route.params.id) : null))
const loading = ref(false)
const saving = ref(false)
const lang = ref<(typeof LOCALES)[number]>('en')

const form = reactive({
  slug: '',
  status: 'DRAFT' as ProductStatus,
  sortOrder: 0,
  name: blank(),
  summary: blank(),
  description: blank(),
  imagesText: '',
  specsText: '',
  bomText: '',
  filesText: '',
  variants: [] as VariantForm[],
})

const statusOptions: ProductStatus[] = ['DRAFT', 'PUBLISHED', 'ARCHIVED']
const kindOptions: VariantKind[] = ['FILE', 'KIT']

function toForm(p: ShopProduct) {
  Object.assign(form, {
    slug: p.slug,
    status: p.status,
    sortOrder: p.sortOrder,
    name: fromMap(p.name),
    summary: fromMap(p.summary),
    description: fromMap(p.description),
    imagesText: (p.images ?? []).join('\n'),
    specsText: formatLines(p.specs, ['key', 'value']),
    bomText: formatLines(p.bom, ['name', 'qty', 'spec']),
    filesText: formatLines(p.files, ['name', 'format', 'version', 'license']),
    variants: p.variants.map((v): VariantForm => {
      const { USD, KRW, ...otherPrices } = v.prices
      return { id: v.id, sku: v.sku, kind: v.kind, name: fromMap(v.name), usd: USD != null ? USD / 100 : null, krw: KRW ?? null, otherPrices, stock: v.stock, weightG: v.weightG, active: v.active }
    }),
  })
}

onMounted(async () => {
  if (id.value == null) return
  loading.value = true
  try {
    toForm(await adminFetchProduct(id.value))
  } finally {
    loading.value = false
  }
})

const addVariant = () =>
  form.variants.push({ sku: '', kind: 'FILE', name: blank(), usd: null, krw: null, otherPrices: {}, stock: null, weightG: null, active: true })

function toInput(): ShopProductInput {
  const nonEmpty = (t: Texts) => (Object.values(t).some((v) => v.trim()) ? toMap(t) : null)
  const rows = (text: string, keys: string[]) => parseLines(text, keys)
  return {
    slug: form.slug.trim(),
    status: form.status,
    sortOrder: form.sortOrder,
    name: toMap(form.name),
    summary: nonEmpty(form.summary),
    description: nonEmpty(form.description),
    images: form.imagesText.split('\n').map((s) => s.trim()).filter(Boolean),
    specs: rows(form.specsText, ['key', 'value']) as ShopProductInput['specs'],
    bom: rows(form.bomText, ['name', 'qty', 'spec']).map((b) => ({ name: b.name, qty: Number(b.qty), spec: b.spec })),
    files: rows(form.filesText, ['name', 'format', 'version', 'license']) as ShopProductInput['files'],
    variants: form.variants.map((v, i) => ({
      id: v.id,
      sku: v.sku.trim(),
      kind: v.kind,
      name: toMap(v.name),
      prices: {
        ...v.otherPrices,
        ...(v.usd != null ? { USD: toMinor(v.usd, 'USD') } : {}),
        ...(v.krw != null ? { KRW: toMinor(v.krw, 'KRW') } : {}),
      },
      stock: v.kind === 'KIT' ? v.stock ?? 0 : null,
      weightG: v.weightG,
      active: v.active,
      sortOrder: i,
    })),
  }
}

async function save() {
  saving.value = true
  try {
    const body = toInput()
    if (id.value == null) {
      const created = await adminCreateProduct(body)
      router.replace({ name: 'shop-admin-edit', params: { id: created.id } })
    } else {
      toForm(await adminUpdateProduct(id.value, body))
    }
    $q.notify({ type: 'positive', message: t('shop.admin.saved') })
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e?.response?.data?.message || t('shop.error') })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <q-page padding class="shop-admin">
    <div class="row items-center justify-between q-mb-md">
      <h4 class="q-my-none">{{ id == null ? t('shop.admin.new') : t('shop.admin.edit') }}</h4>
      <div class="q-gutter-sm">
        <q-btn flat :label="t('shop.admin.back')" :to="{ name: 'shop-admin' }" />
        <q-btn color="primary" icon="save" :label="t('shop.admin.save')" :loading="saving" @click="save" />
      </div>
    </div>
    <q-inner-loading :showing="loading" />

    <q-card flat bordered class="q-mb-md">
      <q-card-section class="row q-col-gutter-md">
        <q-input v-model="form.slug" label="slug" outlined dense class="col-12 col-md-4" :hint="t('shop.admin.slugHint')" />
        <q-select v-model="form.status" :options="statusOptions" :label="t('shop.admin.col.status')" outlined dense class="col-6 col-md-4" />
        <q-input v-model.number="form.sortOrder" type="number" :label="t('shop.admin.sortOrder')" outlined dense class="col-6 col-md-4" />
      </q-card-section>
      <q-separator />
      <q-tabs v-model="lang" align="left" dense>
        <q-tab v-for="l in LOCALES" :key="l" :name="l" :label="l.toUpperCase()" />
      </q-tabs>
      <q-card-section class="q-gutter-md">
        <q-input v-model="form.name[lang]" :label="t('shop.admin.name') + (lang === 'en' ? ' *' : '')" outlined dense />
        <q-input v-model="form.summary[lang]" :label="t('shop.admin.summary')" outlined dense />
        <q-input v-model="form.description[lang]" :label="t('shop.admin.description')" type="textarea" autogrow outlined dense />
      </q-card-section>
    </q-card>

    <q-card flat bordered class="q-mb-md">
      <q-card-section class="q-gutter-md">
        <q-input v-model="form.imagesText" type="textarea" autogrow outlined dense :label="t('shop.admin.images')" :hint="t('shop.admin.imagesHint')" />
        <q-input v-model="form.specsText" type="textarea" autogrow outlined dense :label="t('shop.admin.specs')" hint="key | value" />
        <q-input v-model="form.bomText" type="textarea" autogrow outlined dense :label="t('shop.admin.bom')" hint="name | qty | spec" />
        <q-input v-model="form.filesText" type="textarea" autogrow outlined dense :label="t('shop.admin.files')" hint="name | format | version | license" />
      </q-card-section>
    </q-card>

    <q-card flat bordered>
      <q-card-section class="row items-center justify-between">
        <div class="text-subtitle1">{{ t('shop.admin.variants') }}</div>
        <q-btn flat icon="add" :label="t('shop.admin.addVariant')" @click="addVariant" />
      </q-card-section>
      <q-card-section v-for="(v, i) in form.variants" :key="v.id ?? `new-${i}`" class="shop-admin__variant">
        <div class="row q-col-gutter-sm">
          <q-input v-model="v.sku" label="SKU" outlined dense class="col-12 col-md-3" />
          <q-select v-model="v.kind" :options="kindOptions" :label="t('shop.admin.kind')" outlined dense class="col-6 col-md-2" />
          <q-input v-model="v.name[lang]" :label="`${t('shop.admin.name')} (${lang.toUpperCase()})`" outlined dense class="col-12 col-md-4" />
          <q-toggle v-model="v.active" :label="t('shop.admin.active')" class="col-6 col-md-3" />
          <q-input v-model.number="v.usd" type="number" step="0.01" min="0" label="USD" outlined dense class="col-6 col-md-3" />
          <q-input v-model.number="v.krw" type="number" step="1" min="0" label="KRW" outlined dense class="col-6 col-md-3" />
          <q-input v-if="v.kind === 'KIT'" v-model.number="v.stock" type="number" min="0" :label="t('shop.admin.stock')" outlined dense class="col-6 col-md-3" />
          <q-input v-model.number="v.weightG" type="number" min="1" :label="t('shop.admin.weight')" outlined dense class="col-6 col-md-3" />
        </div>
      </q-card-section>
      <q-card-section v-if="!form.variants.length" class="text-grey-7">{{ t('shop.admin.noVariants') }}</q-card-section>
    </q-card>
  </q-page>
</template>
