<template>
  <div class="cl-page cd-page">
    <ConsultingHeader scrolled />

    <section class="cd-hero">
      <div class="cl-container">
        <h1 class="cd-hero__title">{{ t('about.overview.title') }}</h1>
        <p class="cd-hero__subtitle">{{ t('about.overview.subtitle') }}</p>
      </div>
    </section>

    <section class="cl-container page-about">
      <article class="page-about__card">
        <ul class="page-about__overview-list">
          <li v-for="index in 3" :key="index">
            <span class="page-about__num">{{ index }}</span>
            <p>{{ t(`about.overview.feature${index}`) }}</p>
          </li>
        </ul>
      </article>

      <h2 class="page-about__heading">{{ t('about.features.title') }}</h2>
      <div class="page-about__grid">
        <article v-for="i in 3" :key="i" class="page-about__card page-about__feature">
          <h3>{{ t(`about.features.feature${i}.title`) }}</h3>
          <p>{{ t(`about.features.feature${i}.description`) }}</p>
        </article>
      </div>

      <article class="page-about__card">
        <h2 class="page-about__card-title">{{ t('about.pricing.title') }}</h2>
        <div class="page-about__table-wrap">
          <table class="page-about__table">
            <thead>
              <tr>
                <th scope="col">{{ pricingColumns[0].label }}</th>
                <th scope="col">{{ pricingColumns[1].label }}</th>
                <th scope="col">{{ pricingColumns[2].label }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in pricingRows" :key="row.type">
                <th scope="row">{{ row.type }}</th>
                <td>{{ row.standard }}</td>
                <td>{{ row.premium }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>

      <article class="page-about__card page-about__quote">
        <h2 class="page-about__card-title">{{ t('about.customerFeedback.title') }}</h2>
        <blockquote class="page-about__blockquote">
          <p>{{ t('about.customerFeedback.quote') }}</p>
          <footer>
            <strong>{{ t('about.customerFeedback.authorName') }}</strong>
            <span>{{ t('about.customerFeedback.authorTitle') }}</span>
          </footer>
        </blockquote>
      </article>
    </section>

    <ConsultingFooter />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed } from 'vue'
import ConsultingHeader from '@/components/landing/ConsultingHeader.vue'
import ConsultingFooter from '@/components/landing/ConsultingFooter.vue'

const { t } = useI18n()

const pricingColumns = computed(() => [
  { name: 'type', label: t('about.pricing.criteria'), field: 'type', align: 'left' as const },
  { name: 'standard', label: t('about.pricing.standard'), field: 'standard', align: 'center' as const },
  { name: 'premium', label: t('about.pricing.premium'), field: 'premium', align: 'center' as const }
])

const pricingRows = computed(() => [
  { type: t('about.pricing.team10'), standard: '$9/user', premium: '$25/user' },
  { type: t('about.pricing.team10to50'), standard: '$15/user', premium: '$25/user' },
  { type: t('about.pricing.team50'), standard: '$25/user', premium: '$25/user' }
])
</script>
