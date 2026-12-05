<template>
  <div class="cl-page pf-page">
    <ConsultingHeader scrolled />

    <section class="cd-hero">
      <div class="cl-container">
        <p class="cl-eyebrow">{{ t('consulting.portfolio.eyebrow') }}</p>
        <h1 class="cd-hero__title">{{ t('consulting.portfolio.title') }}</h1>
        <p class="cd-hero__subtitle">{{ t('consulting.portfolio.subtitle') }}</p>
        <nav class="pf-jump" :aria-label="t('consulting.portfolio.title')">
          <a v-for="c in cases" :key="c.key" :href="`#case-${c.key}`" @click.prevent="jump(c.key)">{{ text(c.key).industry }}</a>
        </nav>
        <p class="pf-note">{{ t('consulting.portfolio.anonNote') }}</p>
      </div>
    </section>

    <article
      v-for="(c, idx) in cases"
      :id="`case-${c.key}`"
      :key="c.key"
      class="pf-case"
      :class="{ 'pf-case--alt': idx % 2 === 1, 'is-active': visible.has(c.key) }"
      :data-case="c.key"
    >
      <div class="cl-container">
        <header class="pf-case__head cl-reveal">
          <span class="pf-case__num">{{ String(idx + 1).padStart(2, '0') }}</span>
          <div>
            <p class="pf-case__industry">{{ text(c.key).industry }}</p>
            <h2 class="pf-case__title">{{ text(c.key).title }}</h2>
            <p class="pf-case__summary">{{ text(c.key).summary }}</p>
          </div>
        </header>

        <dl class="pf-metrics cl-reveal" style="--i: 1">
          <div v-for="m in text(c.key).metrics" :key="m.label" class="pf-metrics__item">
            <dt>{{ m.label }}</dt>
            <dd>{{ m.value }}</dd>
          </div>
        </dl>

        <div class="pf-case__grid">
          <PortfolioShot class="cl-reveal" style="--i: 2" :variant="c.shot" :url="c.url" :caption="text(c.key).shot" />
          <div class="cl-reveal" style="--i: 3">
            <h3 class="pf-case__h">{{ t('consulting.portfolio.archTitle') }}</h3>
            <PortfolioArchitecture :layers="c.layers" :label="text(c.key).title" :highlight="hl[c.key]" />
          </div>
        </div>

        <div class="pf-case__grid pf-case__grid--text">
          <section class="cl-reveal" style="--i: 4">
            <h3 class="pf-case__h">{{ t('consulting.portfolio.challenge') }}</h3>
            <p class="pf-case__p">{{ text(c.key).challenge }}</p>
            <h3 class="pf-case__h">{{ t('consulting.portfolio.solution') }}</h3>
            <ul class="pf-list">
              <li v-for="(s, i) in text(c.key).solution" :key="i">{{ s }}</li>
            </ul>
          </section>
          <section class="cl-reveal" style="--i: 5">
            <h3 class="pf-case__h">{{ t('consulting.portfolio.ops') }}</h3>
            <ul class="pf-list pf-list--ops">
              <li v-for="(s, i) in text(c.key).ops" :key="i">{{ s }}</li>
            </ul>
            <ul class="pf-tags">
              <li v-for="tag in c.tags" :key="tag">
                <button type="button" :class="{ 'is-on': hl[c.key] === tag }" @click="toggleHl(c.key, tag)">{{ tag }}</button>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </article>

    <section class="cl-cta pf-cta">
      <div class="cl-container cl-container--narrow">
        <h2 class="cl-cta__title">{{ t('consulting.portfolio.ctaTitle') }}</h2>
        <p class="cl-cta__subtitle">{{ t('consulting.portfolio.ctaDesc') }}</p>
        <router-link to="/consulting/documents" class="cl-btn cl-btn--primary">{{ t('consulting.nav.documents') }}</router-link>
      </div>
    </section>

    <ConsultingFooter />
  </div>
</template>

<script setup lang="ts">
/**
 * 운영·구성 포트폴리오 (/portfolio)
 * - 회사·서비스를 특정할 수 없도록 업종·구성·운영 방식만 기술
 * - 스크린샷은 실데이터 없는 목업(PortfolioShot)
 */
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ConsultingHeader from '@/components/landing/ConsultingHeader.vue'
import ConsultingFooter from '@/components/landing/ConsultingFooter.vue'
import PortfolioShot from '@/components/landing/PortfolioShot.vue'
import PortfolioArchitecture, { type ArchLayer } from '@/components/landing/PortfolioArchitecture.vue'
import { resolveMessages } from '@/utils/i18n-resolve'

interface CaseText {
  industry: string
  title: string
  summary: string
  shot: string
  challenge: string
  solution: string[]
  ops: string[]
  metrics: { label: string; value: string }[]
}

interface CaseDef {
  key: string
  shot: 'crm' | 'ops' | 'tutor' | 'vision'
  url: string
  layers: ArchLayer[]
  tags: string[]
}

const cases: CaseDef[] = [
  {
    key: 'finance',
    shot: 'crm',
    url: 'crm.example.internal',
    layers: [
      { key: 'client', nodes: ['Vue 3 SPA (CRM)', 'Research Layout', 'AI Chat Widget'] },
      { key: 'api', nodes: ['NestJS /api/v2', 'Legacy Express', 'LDAP SSO'] },
      { key: 'ai', nodes: ['Copilot (RAG)', 'pgvector', 'STT Service'] },
      { key: 'data', nodes: ['MariaDB · Prisma', 'Flyway', 'Filing / Price Sync Batch'] },
      { key: 'ops', nodes: ['Docker Compose (infra / service)', 'OpenTelemetry', 'pnpm Monorepo'] }
    ],
    tags: ['NestJS', 'Prisma', 'RAG', 'pgvector', 'STT', 'LDAP', 'OpenTelemetry']
  },
  {
    key: 'care',
    shot: 'ops',
    url: 'ops.example.internal',
    layers: [
      { key: 'client', nodes: ['Vue 3 (v3)', 'React TSX', 'Legacy JSP', 'Mobile Web'] },
      { key: 'edge', nodes: ['nginx (envsubst template)'] },
      { key: 'api', nodes: ['Spring Boot REST', 'eGovFramework (Legacy)', 'Batch Server'] },
      { key: 'data', nodes: ['RDBMS', 'Redis', 'MinIO', 'DW Batch'] },
      { key: 'ops', nodes: ['CI Pipeline', 'Private Registry', 'Prometheus', 'Grafana', 'Tempo', 'Blackbox'] }
    ],
    tags: ['Spring Boot', 'eGovFramework', 'Vue 3', 'React', 'Prometheus', 'Grafana', 'Tempo']
  },
  {
    key: 'edu',
    shot: 'tutor',
    url: 'app.example.edu',
    layers: [
      { key: 'client', nodes: ['Vue 3 · Vuetify', 'vue-i18n (multi-country)'] },
      { key: 'edge', nodes: ['nginx Gateway (TLS)', 'Tenant Resolver'] },
      { key: 'api', nodes: ['Spring Boot api', 'core', 'external', 'batch'] },
      { key: 'data', nodes: ['Tenant Schema × N', 'JPA · QueryDSL · MyBatis', 'S3 Storage'] },
      { key: 'integration', nodes: ['PG × 3', 'Messenger Bots', 'Calendar', 'SNS Auto-post'] },
      { key: 'ops', nodes: ['GHCR', 'Docker Compose'] }
    ],
    tags: ['Spring Boot', 'QueryDSL', 'Tenant', 'Vue 3', 'i18n', 'PG']
  },
  {
    key: 'vision',
    shot: 'vision',
    url: 'vision.example.ai',
    layers: [
      { key: 'device', nodes: ['Edge Camera', 'ESP32 Pan/Tilt'] },
      { key: 'ai', nodes: ['OpenCV Capture', 'VLM Judge (FastAPI)'] },
      { key: 'api', nodes: ['NestJS', 'Express Router', 'RBAC / Identity'] },
      { key: 'data', nodes: ['MySQL · Prisma × 5', 'Redis · Bull', 'SSE'] },
      { key: 'client', nodes: ['Vue 3 · Quasar', 'Live Stream', 'Auto-PR Console'] },
      { key: 'ops', nodes: ['GHCR', 'Docker', 'Smoke Test'] }
    ],
    tags: ['NestJS', 'Prisma', 'FastAPI', 'VLM', 'OpenCV', 'ESP32', 'Quasar']
  }
]

const { t, tm, rt } = useI18n()
const text = (key: string) => resolveMessages<CaseText>(tm, rt, `consulting.portfolio.cases.${key}`)

const hl = reactive<Record<string, string | undefined>>({})
function toggleHl(key: string, tag: string) {
  hl[key] = hl[key] === tag ? undefined : tag
}

function jump(key: string) {
  document.getElementById(`case-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const visible = ref(new Set<string>())
let io: IntersectionObserver | undefined
onMounted(() => {
  io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const key = (e.target as HTMLElement).dataset.case
      if (e.isIntersecting && key) visible.value = new Set(visible.value).add(key)
    })
  }, { threshold: 0.12 })
  document.querySelectorAll('.pf-case').forEach((el) => io?.observe(el))
})
onBeforeUnmount(() => io?.disconnect())
</script>
