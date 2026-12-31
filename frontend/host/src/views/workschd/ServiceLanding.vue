<template>
  <div class="cl-page cd-page svc-landing">
    <section
      v-for="(block, index) in landingBlocks"
      :key="block.product"
      :id="block.anchorId"
      class="svc-landing__block"
      :class="{ 'svc-landing__block--follows': index > 0 }"
      :data-testid="`service-landing-${block.product}`"
    >
      <section class="cd-hero svc-landing__hero">
        <div class="cl-container">
          <p class="svc-landing__hook" :data-testid="block.hookTestId">{{ t(`${block.prefix}.hook`) }}</p>
          <h1 class="cd-hero__title">{{ t(`${block.prefix}.title`) }}</h1>
          <p class="cd-hero__subtitle">{{ t(`${block.prefix}.subtitle`) }}</p>
          <div class="svc-landing__actions">
            <router-link :to="{ name: 'WorkschdSignup' }" class="cl-btn cl-btn--primary">
              {{ t(`${block.prefix}.cta`) }}
            </router-link>
            <router-link
              :to="{ name: 'FuneralHubLanding', hash: block.crossHash }"
              class="cl-btn cl-btn--ghost"
            >
              {{ t(`${block.crossLinkKey}`) }} →
            </router-link>
          </div>
        </div>
      </section>

      <section class="cl-container svc-landing__body">
        <h2 class="svc-landing__heading">{{ t('serviceLanding.benefitsTitle') }}</h2>
        <div class="svc-landing__grid">
          <article v-for="i in 3" :key="i" class="svc-landing__card">
            <span class="svc-landing__num">{{ i }}</span>
            <h3>{{ t(`${block.prefix}.benefit${i}.title`) }}</h3>
            <p>{{ t(`${block.prefix}.benefit${i}.description`) }}</p>
          </article>
        </div>
      </section>
    </section>

    <ConsultingFooter />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import ConsultingFooter from '@/components/landing/ConsultingFooter.vue'

const { t } = useI18n()

// funeralHub·상조 근무를 한 URL에서 묶어 판다 — 섹션 앵커로 서로 이어 준다.
const landingBlocks = [
  {
    product: 'funeralHub',
    prefix: 'serviceLanding.funeralHub',
    anchorId: 'funeral-hub',
    hookTestId: 'service-landing-hook',
    crossHash: '#sangjo',
    crossLinkKey: 'serviceLanding.funeralHub.crossLink',
  },
  {
    product: 'sangjo',
    prefix: 'serviceLanding.sangjo',
    anchorId: 'sangjo',
    hookTestId: 'service-landing-sangjo-hook',
    crossHash: '#funeral-hub',
    crossLinkKey: 'serviceLanding.sangjo.crossLink',
  },
] as const
</script>
