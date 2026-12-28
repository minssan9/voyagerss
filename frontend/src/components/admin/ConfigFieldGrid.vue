<template>
  <div class="admin-config-grid">
    <div
      v-for="item in items"
      :key="item.key"
      class="admin-config-grid__field"
      :class="{ 'admin-config-grid__field--wide': isWide(item.key) }"
    >
      <q-toggle
        v-if="isToggle(item.key)"
        :model-value="values[item.key] === 'true'"
        :label="item.key"
        color="primary"
        :data-testid="item.key === 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED' ? 'config-kakao-notifications' : undefined"
        @update:model-value="(on) => $emit('update', item.key, on ? 'true' : 'false')"
      />
      <q-input
        v-else
        :model-value="item.isSecret ? secrets[item.key] ?? '' : values[item.key] ?? ''"
        :label="item.key"
        :type="inputType(item)"
        :autogrow="isJson(item.key)"
        :hint="item.description || undefined"
        outlined
        dense
        stack-label
        autocomplete="off"
        @update:model-value="(value) => onInput(item, String(value ?? ''))"
      />
      <ApiKeyAcquisitionGuide v-if="hasGuide(item.key)" :config-key="item.key" />
    </div>
  </div>
</template>

<script setup lang="ts">
import ApiKeyAcquisitionGuide from '@/modules/workschd/components/admin/ApiKeyAcquisitionGuide.vue'
import { guideForConfigKey } from '@/modules/workschd/config/api-key-acquisition-guides'
import type { ConfigCatalogItem } from '@/modules/workschd/api/api-system-config'

defineProps<{
  items: ConfigCatalogItem[]
  values: Record<string, string>
  secrets: Record<string, string>
}>()

const emit = defineEmits<{
  update: [key: string, value: string]
  secret: [key: string, value: string]
}>()

function isToggle(key: string): boolean {
  return key.endsWith('_ENABLED') || key === 'CORS_ENABLED' || key === 'HELMET_ENABLED' || key === 'ENABLE_CACHE' || key === 'ENABLE_SCHEDULER' || key === 'WEEKEND_DATA_COLLECTION'
}

function isJson(key: string): boolean {
  return key.includes('JSON')
}

function isWide(key: string): boolean {
  return /JSON|URL|ORIGINS|ADDRESS|OVERRIDES|PATH/.test(key)
}

function inputType(item: ConfigCatalogItem): 'password' | 'textarea' | 'text' {
  if (item.isSecret) return 'password'
  if (isJson(item.key)) return 'textarea'
  return 'text'
}

function hasGuide(key: string): boolean {
  return Boolean(guideForConfigKey(key))
}

function onInput(item: ConfigCatalogItem, value: string) {
  if (item.isSecret) emit('secret', item.key, value)
  else emit('update', item.key, value)
}
</script>
