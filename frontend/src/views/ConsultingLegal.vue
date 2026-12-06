<template>
  <div class="cl-page cd-page">
    <ConsultingHeader scrolled />

    <section class="cd-hero">
      <div class="cl-container">
        <p class="cl-eyebrow">{{ t('consulting.legal.eyebrow') }}</p>
        <h1 class="cd-hero__title">{{ t(`${base}.title`) }}</h1>
        <p class="cd-hero__subtitle">{{ t('consulting.legal.effective', { date: t('consulting.legal.effectiveDate') }) }}</p>
      </div>
    </section>

    <section class="cl-container cl-legal">
      <nav class="cl-legal__tabs" :aria-label="t('consulting.legal.eyebrow')">
        <router-link
          v-for="d in LEGAL_DOCS"
          :key="d"
          :to="`/legal/${d}`"
          class="cl-legal__tab"
          :class="{ 'cl-legal__tab--active': d === doc }"
        >
          {{ t(`consulting.legal.${d}.title`) }}
        </router-link>
      </nav>

      <p class="cl-legal__intro">{{ t(`${base}.intro`, params) }}</p>
      <article v-for="(section, i) in sections" :key="`${doc}-${i}`" class="cl-legal__section" :data-test="`legal-section-${i}`">
        <h2>{{ i + 1 }}. {{ t(`${base}.sections.${i}.title`, params) }}</h2>
        <p v-for="(_, j) in section.body" :key="j">{{ t(`${base}.sections.${i}.body.${j}`, params) }}</p>
      </article>
    </section>

    <ConsultingFooter />
  </div>
</template>

<script setup lang="ts">
/**
 * 컨설팅 사이트 약관 페이지 — /legal/refund · /legal/terms · /legal/privacy
 * 문구는 i18n `consulting.legal.<doc>` (관리자 문구 편집으로 DB 수정 가능),
 * 사업자명·연락처는 DB(system_config, category='frontend') 값을 {company} {email} {address} 로 치환
 */
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppConfigStore } from '@/stores/common/store_app_config'
import ConsultingHeader from '@/components/landing/ConsultingHeader.vue'
import ConsultingFooter from '@/components/landing/ConsultingFooter.vue'
import { DEFAULT_COMPANY_ADDRESS_EN } from '@/utils/company'

const LEGAL_DOCS = ['terms', 'refund', 'privacy'] as const
const props = defineProps<{ doc: (typeof LEGAL_DOCS)[number] }>()

const { t, tm } = useI18n()
const appConfig = useAppConfigStore()
const doc = computed(() => props.doc)
const base = computed(() => `consulting.legal.${doc.value}`)
const sections = computed(() => (tm(`${base.value}.sections`) as Array<{ body: unknown[] }>) ?? [])
const params = computed(() => ({
  company: appConfig.get('COMPANY_NAME_EN').trim() || 'VoyagerSS',
  email: appConfig.get('CONSULTING_CONTACT_EMAIL').trim() || '-',
  address: appConfig.get('COMPANY_ADDRESS_EN').trim() || DEFAULT_COMPANY_ADDRESS_EN,
}))
</script>
