<script setup lang="ts">
/**
 * 우측 서랍 도움말 진입점 — /help, /help/:section
 * 문구는 i18n `help.*` (ko/en/ja)
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import ConsultingHeader from '@/components/landing/ConsultingHeader.vue'
import ConsultingFooter from '@/components/landing/ConsultingFooter.vue'

const SECTION_IDS = [
  'aviation-charts',
  'consulting',
  'billing',
  'consulting-admin',
  'appearance',
] as const

type SectionId = (typeof SECTION_IDS)[number]

const SECTION_ROUTES: Record<SectionId, string> = {
  'aviation-charts': '/aviation/charts',
  consulting: '/',
  billing: '/account/billing',
  'consulting-admin': '/consulting-admin/payments',
  appearance: '/platform',
}

const { t, te } = useI18n()
const route = useRoute()

const sectionId = computed(() => {
  const raw = typeof route.params.section === 'string' ? route.params.section : ''
  return SECTION_IDS.includes(raw as SectionId) ? (raw as SectionId) : null
})

const heroTitle = computed(() =>
  sectionId.value ? t(`help.sections.${sectionId.value}.title`) : t('help.title')
)

const heroSubtitle = computed(() =>
  sectionId.value ? t(`help.sections.${sectionId.value}.blurb`) : t('help.subtitle')
)

const howSteps = computed(() => {
  if (!sectionId.value) return [] as string[]
  const key = `help.sections.${sectionId.value}.how`
  const steps: string[] = []
  for (let i = 0; i < 12; i++) {
    const stepKey = `${key}.${i}`
    if (!te(stepKey)) break
    steps.push(t(stepKey))
  }
  return steps
})
</script>

<template>
  <div class="cl-page cd-page">
    <ConsultingHeader scrolled />

    <section class="cd-hero">
      <div class="cl-container">
        <router-link v-if="sectionId" class="page-help__back" to="/help">{{ t('help.back') }}</router-link>
        <h1 class="cd-hero__title">{{ heroTitle }}</h1>
        <p class="cd-hero__subtitle">{{ heroSubtitle }}</p>
        <p v-if="!sectionId" class="page-help__meta">{{ t('help.updated') }}</p>
      </div>
    </section>

    <section class="cl-container page-help" data-testid="help-page">
      <div v-if="!sectionId" class="page-help__index" aria-label="help topics">
        <router-link
          v-for="id in SECTION_IDS"
          :key="id"
          class="page-help__card"
          :to="`/help/${id}`"
          :data-testid="`help-topic-${id}`"
        >
          <span class="page-help__card-title">{{ t(`help.sections.${id}.title`) }}</span>
          <span class="page-help__card-blurb">{{ t(`help.sections.${id}.blurb`) }}</span>
        </router-link>
      </div>

      <article v-else class="page-help__body">
        <h2 class="page-help__h2">{{ t('help.headingWhat') }}</h2>
        <p class="page-help__p">{{ t(`help.sections.${sectionId}.what`) }}</p>

        <h2 class="page-help__h2">{{ t('help.headingHow') }}</h2>
        <ol class="page-help__steps">
          <li v-for="(step, i) in howSteps" :key="i">{{ step }}</li>
        </ol>

        <h2 class="page-help__h2">{{ t('help.headingRecent') }}</h2>
        <p class="page-help__p">{{ t(`help.sections.${sectionId}.recent`) }}</p>

        <p class="page-help__actions">
          <router-link class="cl-btn cl-btn--primary page-help__cta" :to="SECTION_ROUTES[sectionId]">
            {{ t('help.openScreen') }}
          </router-link>
        </p>
      </article>
    </section>

    <ConsultingFooter />
  </div>
</template>
