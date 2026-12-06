<template>
  <div class="pf-arch" role="img" :aria-label="label">
    <div v-for="(layer, i) in layers" :key="layer.key" class="pf-arch__layer">
      <span class="pf-arch__label">{{ t(`consulting.portfolio.layers.${layer.key}`) }}</span>
      <ul class="pf-arch__nodes">
        <li
          v-for="node in layer.nodes"
          :key="node"
          class="pf-arch__node"
          :class="{ 'is-hl': highlight && node.includes(highlight) }"
        >{{ node }}</li>
      </ul>
      <span v-if="i < layers.length - 1" class="pf-arch__arrow" aria-hidden="true" />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 계층형 시스템 구성도 (위 → 아래 요청 흐름)
 * 예) <PortfolioArchitecture :layers="[{ key: 'client', nodes: ['Vue 3'] }]" label="..." />
 */
import { useI18n } from 'vue-i18n'

export interface ArchLayer { key: string; nodes: string[] }

defineProps<{ layers: ArchLayer[]; label: string; highlight?: string }>()

const { t } = useI18n()
</script>
