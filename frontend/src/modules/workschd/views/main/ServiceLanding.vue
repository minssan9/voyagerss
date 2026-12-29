<template>
  <div class="cl-page cd-page svc-landing" :data-testid="`service-landing-${product}`">
    <ConsultingHeader scrolled />

    <section class="cd-hero svc-landing__hero">
      <div class="cl-container">
        <p class="svc-landing__hook" data-testid="service-landing-hook">{{ t(`${prefix}.hook`) }}</p>
        <h1 class="cd-hero__title">{{ t(`${prefix}.title`) }}</h1>
        <p class="cd-hero__subtitle">{{ t(`${prefix}.subtitle`) }}</p>
        <div class="svc-landing__actions">
          <router-link :to="{ name: 'WorkschdSignup' }" class="cl-btn cl-btn--primary">
            {{ t(`${prefix}.cta`) }}
          </router-link>
          <router-link :to="crossLink.to" class="cl-btn cl-btn--ghost">
            {{ crossLink.label }} →
          </router-link>
        </div>
      </div>
    </section>

    <section class="cl-container svc-landing__body">
      <h2 class="svc-landing__heading">{{ t('serviceLanding.benefitsTitle') }}</h2>
      <div class="svc-landing__grid">
        <article v-for="i in 3" :key="i" class="svc-landing__card">
          <span class="svc-landing__num">{{ i }}</span>
          <h3>{{ t(`${prefix}.benefit${i}.title`) }}</h3>
          <p>{{ t(`${prefix}.benefit${i}.description`) }}</p>
        </article>
      </div>
    </section>

    <ConsultingFooter />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ConsultingHeader from '@/components/landing/ConsultingHeader.vue'
import ConsultingFooter from '@/components/landing/ConsultingFooter.vue'

const props = defineProps<{ product: 'funeralHub' | 'sangjo' }>()

const { t } = useI18n()

const prefix = computed(() => `serviceLanding.${props.product}`)

// 두 상품을 묶음으로 팔기 때문에 서로의 랜딩으로 이어 준다.
const crossLink = computed(() =>
  props.product === 'funeralHub'
    ? { to: { name: 'SangjoLanding' }, label: t('serviceLanding.funeralHub.crossLink') }
    : { to: { name: 'FuneralHubLanding' }, label: t('serviceLanding.sangjo.crossLink') }
)
</script>
