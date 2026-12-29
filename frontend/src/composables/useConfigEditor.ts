import { computed, inject, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { routerKey, routeLocationKey } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  fetchConfigBatchValues,
  fetchConfigCatalog,
  fetchConfigValue,
  reloadSystemConfig,
  saveConfigValue,
  type ConfigCatalogItem,
} from '@/modules/workschd/api/api-system-config'

export function useConfigEditor() {
  const router = inject(routerKey, null)
  const route = inject(routeLocationKey, null)
  const { t } = useI18n()
  const catalog = ref<ConfigCatalogItem[]>([])
  const values = reactive<Record<string, string>>({})
  const secrets = reactive<Record<string, string>>({})
  const secretConfigured = reactive<Record<string, boolean>>({})
  const original: Record<string, string> = {}
  const loadError = ref('')
  const saving = ref(false)
  const loading = ref(false)

  const isDirty = computed(() => catalog.value.some(changed))

  async function applyCatalogItems(items: ConfigCatalogItem[], batchKeys?: string[]) {
    const keys = batchKeys ?? items.map((item) => item.key)
    if (keys.length) {
      const batch = await fetchConfigBatchValues(keys)
      for (const row of batch) {
        secretConfigured[row.key] = row.secretConfigured
        if (items.find((i) => i.key === row.key)?.isSecret) {
          values[row.key] = ''
          original[row.key] = row.value === '********' ? '********' : ''
        } else {
          values[row.key] = row.value || (row.key.endsWith('_ENABLED') ? 'false' : '')
          original[row.key] = String(values[row.key])
        }
        secrets[row.key] = ''
      }
      catalog.value = items
      return
    }
    for (const item of items) {
      const detail = await fetchConfigValue(item.key)
      values[item.key] = detail?.value || (item.key.endsWith('_ENABLED') ? 'false' : '')
      original[item.key] = String(values[item.key])
      secretConfigured[item.key] = Boolean(detail?.secretConfigured)
      secrets[item.key] = ''
    }
    catalog.value = items
  }

  async function load(categories: string[], keys?: string[]) {
    loadError.value = ''
    loading.value = true
    try {
      let items = await fetchConfigCatalog(categories)
      if (keys?.length) {
        const allow = new Set(keys)
        items = items.filter((item) => allow.has(item.key))
      }
      await applyCatalogItems(items, keys?.length ? keys : items.map((i) => i.key))
    } finally {
      loading.value = false
    }
  }

  function changed(item: ConfigCatalogItem): boolean {
    if (!(item.key in original)) return false
    return item.isSecret
      ? Boolean(String(secrets[item.key] ?? '').trim())
      : String(values[item.key] ?? '') !== original[item.key]
  }

  function discard(items = catalog.value) {
    for (const item of items) {
      if (item.isSecret) secrets[item.key] = ''
      else values[item.key] = original[item.key] ?? ''
    }
  }

  async function save(items = catalog.value) {
    saving.value = true
    try {
      for (const item of items) {
        if (!changed(item)) continue
        const value = item.isSecret ? secrets[item.key] : values[item.key]
        if (item.isSecret && !String(value ?? '').trim()) continue
        if (!item.isSecret && String(value ?? '') === original[item.key]) continue
        await saveConfigValue(item.key, {
          value: String(value ?? ''),
          category: item.category,
          isEncrypted: item.isSecret,
        })
      }
      const saved = new Set(items.map((item) => item.key))
      const pending = catalog.value
        .filter((item) => !saved.has(item.key) && changed(item))
        .map((item) => ({ key: item.key, value: values[item.key], secret: secrets[item.key] }))
      await reloadSystemConfig().catch(() => undefined)
      const keys = catalog.value.map((item) => item.key)
      await applyCatalogItems(catalog.value, keys)
      for (const item of pending) {
        values[item.key] = item.value
        secrets[item.key] = item.secret ?? ''
      }
    } finally {
      saving.value = false
    }
  }

  function confirmDiscard(): boolean {
    return !isDirty.value || window.confirm(t('integrationsAdmin.leaveConfirm'))
  }

  function beforeUnload(event: BeforeUnloadEvent) {
    if (!isDirty.value) return
    event.preventDefault()
    event.returnValue = ''
  }

  let removeGuard: (() => void) | undefined
  onMounted(() => {
    window.addEventListener('beforeunload', beforeUnload)
    const path = route?.path
    if (router) {
      removeGuard = router.beforeEach((to, from) => {
        if (from.path !== path || to.path === from.path) return true
        return confirmDiscard()
      })
    }
  })
  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', beforeUnload)
    removeGuard?.()
  })

  return { catalog, values, secrets, secretConfigured, loadError, saving, loading, isDirty, load, save, discard, changed, confirmDiscard }
}