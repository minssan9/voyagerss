import { reactive, ref } from 'vue'
import {
  fetchConfigCatalog,
  fetchConfigValue,
  reloadSystemConfig,
  saveConfigValue,
  type ConfigCatalogItem,
} from '@/modules/workschd/api/api-system-config'

export function useConfigEditor() {
  const catalog = ref<ConfigCatalogItem[]>([])
  const values = reactive<Record<string, string>>({})
  const secrets = reactive<Record<string, string>>({})
  const loadError = ref('')
  const saving = ref(false)

  async function load(categories: string[], keys?: string[]) {
    loadError.value = ''
    catalog.value = await fetchConfigCatalog(categories)
    if (keys?.length) {
      const allow = new Set(keys)
      catalog.value = catalog.value.filter((item) => allow.has(item.key))
    }
    for (const item of catalog.value) {
      const detail = await fetchConfigValue(item.key)
      values[item.key] = detail?.value || (item.key.endsWith('_ENABLED') ? 'false' : '')
      if (item.isSecret) secrets[item.key] = ''
    }
  }

  async function save(items = catalog.value) {
    saving.value = true
    try {
      for (const item of items) {
        const value = item.isSecret ? secrets[item.key] : values[item.key]
        if (item.isSecret && !String(value ?? '').trim()) continue
        await saveConfigValue(item.key, {
          value: String(value ?? ''),
          category: item.category,
          isEncrypted: item.isSecret,
        })
      }
      await reloadSystemConfig().catch(() => undefined)
      await load(
        [...new Set(catalog.value.map((item) => item.category))],
        catalog.value.map((item) => item.key),
      )
    } finally {
      saving.value = false
    }
  }

  return { catalog, values, secrets, loadError, saving, load, save }
}
