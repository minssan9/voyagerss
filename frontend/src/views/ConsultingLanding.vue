<template>
  <div ref="pageRef" class="cl-page">
    <ConsultingHeader :active-id="SECTION_IDS[activeIndex]" :scrolled="activeIndex > 0" />

    <!-- 섹션 인디케이터 -->
    <nav class="cl-dots" aria-label="sections">
      <button
        v-for="(id, i) in SECTION_IDS"
        :key="id"
        type="button"
        class="cl-dots__dot"
        :class="{ 'is-active': i === activeIndex }"
        :aria-label="id"
        @click="goTo(id)"
      />
    </nav>

    <!-- 1. Hero : 3D 뉴럴 글로브 -->
    <section id="top" class="cl-snap cl-hero" data-section @pointermove="onHeroMove" @pointerleave="onHeroLeave">
      <NeuralGlobe class="cl-hero__globe" />
      <div class="cl-hero__content">
        <p class="cl-eyebrow cl-reveal" style="--i: 0">{{ t('consulting.hero.eyebrow') }}</p>
        <h1 class="cl-hero__title cl-reveal" style="--i: 1">{{ t('consulting.hero.title') }}</h1>
        <p class="cl-hero__subtitle cl-reveal" style="--i: 2">{{ t('consulting.hero.subtitle') }}</p>
        <div class="cl-hero__actions cl-reveal" style="--i: 3">
          <router-link to="/consulting/documents" class="cl-btn cl-btn--primary">{{ t('consulting.hero.ctaPrimary') }}</router-link>
          <a href="#engagement" class="cl-btn cl-btn--ghost" @click.prevent="goTo('engagement')">{{ t('consulting.hero.ctaSecondary') }} →</a>
        </div>
        <p class="cl-hero__micro cl-reveal" style="--i: 4">{{ t('consulting.hero.micro') }}</p>
        <ul class="cl-stats">
          <li v-for="(stat, i) in stats" :key="i" class="cl-stats__item cl-reveal" :style="{ '--i': 4 + i }">
            <span class="cl-stats__value">{{ stat.value }}</span>
            <span class="cl-stats__label">{{ stat.label }}</span>
          </li>
        </ul>
      </div>
      <button type="button" class="cl-scroll-hint" aria-label="next" @click="goTo('problem')"><span /></button>
    </section>

    <!-- 2. Problem : 만들기는 쉬워졌지만 운영은 어렵다 -->
    <section id="problem" class="cl-snap cl-section cl-section--alt" data-section>
      <div class="cl-container">
        <header class="cl-section__header">
          <h2 class="cl-section__title cl-section__title--preline cl-reveal" style="--i: 0">{{ t('consulting.problem.title') }}</h2>
          <p class="cl-section__subtitle cl-reveal" style="--i: 1">{{ t('consulting.problem.subtitle') }}</p>
        </header>
        <div class="cl-grid cl-grid--2">
          <article v-for="(item, i) in problems" :key="i" class="cl-card cl-reveal" :style="{ '--i': 2 + i }">
            <span class="cl-card__icon-wrap"><q-icon :name="item.icon" size="28px" class="cl-card__icon" /></span>
            <h3 class="cl-card__title">{{ item.title }}</h3>
            <p class="cl-card__text">{{ item.text }}</p>
          </article>
        </div>
      </div>
    </section>

    <!-- 3. Services : 대신 맡는 네 가지 -->
    <section id="services" class="cl-snap cl-section" data-section>
      <div class="cl-container">
        <header class="cl-section__header">
          <h2 class="cl-section__title cl-reveal" style="--i: 0">{{ t('consulting.services.title') }}</h2>
          <p class="cl-section__subtitle cl-reveal" style="--i: 1">{{ t('consulting.services.subtitle') }}</p>
        </header>
        <div class="cl-grid cl-grid--2 cl-tilt-stage">
          <div v-for="(item, i) in services" :key="i" class="cl-reveal cl-reveal--3d" :style="{ '--i': 2 + i }">
            <article class="cl-card cl-tilt" @pointermove="onTilt" @pointerleave="onTiltLeave">
              <span class="cl-card__glare" />
              <span class="cl-card__icon-wrap"><q-icon :name="item.icon" size="28px" class="cl-card__icon" /></span>
              <h3 class="cl-card__title">{{ item.title }}</h3>
              <p class="cl-card__text">{{ item.text }}</p>
            </article>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. Process : 2D 타임라인 드로잉 + 펄스 -->
    <section id="process" class="cl-snap cl-section cl-section--alt" data-section>
      <div class="cl-container">
        <header class="cl-section__header">
          <h2 class="cl-section__title cl-reveal" style="--i: 0">{{ t('consulting.process.title') }}</h2>
          <p class="cl-section__subtitle cl-reveal" style="--i: 1">{{ t('consulting.process.subtitle') }}</p>
        </header>
        <div class="cl-timeline">
          <div class="cl-timeline__track"><span class="cl-timeline__fill" /><span class="cl-timeline__pulse" /></div>
          <ol class="cl-steps">
            <li v-for="(step, i) in steps" :key="i" class="cl-steps__item cl-reveal" :style="{ '--i': 2 + i * 2 }">
              <span class="cl-steps__node"><span>{{ String(i + 1).padStart(2, '0') }}</span></span>
              <h3 class="cl-steps__title">{{ step.title }}</h3>
              <p class="cl-steps__text">{{ step.text }}</p>
            </li>
          </ol>
        </div>
      </div>
    </section>

    <!-- 5. Audience : 이런 분께 맞습니다 -->
    <section id="audience" class="cl-snap cl-section cl-section--alt" data-section>
      <div class="cl-container cl-container--narrow">
        <header class="cl-section__header">
          <h2 class="cl-section__title cl-reveal" style="--i: 0">{{ t('consulting.audience.title') }}</h2>
          <p class="cl-section__subtitle cl-reveal" style="--i: 1">{{ t('consulting.audience.subtitle') }}</p>
        </header>
        <ul class="cl-audience">
          <li v-for="(item, i) in audience" :key="i" class="cl-audience__item cl-reveal cl-reveal--left" :style="{ '--i': 2 + i }">
            <q-icon name="check_circle" size="22px" /> {{ item }}
          </li>
        </ul>
      </div>
    </section>

    <!-- 6. Engagement : 가격 / 협업 모델 -->
    <section id="engagement" class="cl-snap cl-section" data-section>
      <div class="cl-container">
        <header class="cl-section__header">
          <h2 class="cl-section__title cl-reveal" style="--i: 0">{{ t('consulting.engagement.title') }}</h2>
          <p class="cl-section__subtitle cl-reveal" style="--i: 1">{{ t('consulting.engagement.subtitle') }}</p>
          <div class="cl-rate cl-reveal" style="--i: 2">
            <span class="cl-rate__label">{{ t('consulting.engagement.rateLabel') }}</span>
            <span class="cl-rate__price">{{ hourlyRate }}<small> / {{ t('consulting.engagement.rateUnit') }}</small></span>
          </div>
          <p class="cl-rate__note cl-reveal" style="--i: 3">{{ t('consulting.engagement.rateNote') }}</p>
          <div v-if="hourlyReady" class="cl-buy cl-reveal" style="--i: 4">
            <label class="cl-buy__label" for="cl-buy-hours">{{ t('consulting.checkout.hours') }}</label>
            <input
              id="cl-buy-hours"
              v-model.number="hours"
              class="cl-buy__hours"
              type="number"
              min="1"
              :max="MAX_HOURS"
              step="1"
              @change="hours = clampHours(hours)"
            />
            <button
              type="button"
              class="cl-btn cl-btn--primary"
              :disabled="checkoutBusy !== null"
              data-test="checkout-hourly"
              @click="startCheckout('HOURLY')"
            >
              {{ t('consulting.checkout.bookHours', { hours, total: hoursTotal }) }}
            </button>
          </div>
          <i18n-t keypath="consulting.checkout.agree" tag="p" class="cl-agree" v-if="hourlyReady">
            <template #terms><router-link to="/legal/terms">{{ t('consulting.legal.terms.title') }}</router-link></template>
            <template #refund><router-link to="/legal/refund">{{ t('consulting.legal.refund.title') }}</router-link></template>
          </i18n-t>
        </header>
        <div class="cl-plans">
          <article
            v-for="(plan, i) in plans"
            :key="i"
            class="cl-plan"
            :class="[`cl-plan--pos${i}`, { 'cl-plan--featured': i === FEATURED_PLAN }]"
          >
            <span v-if="i === FEATURED_PLAN" class="cl-plan__badge">{{ t('consulting.engagement.recommended') }}</span>
            <h3 class="cl-plan__name">{{ plan.name }}</h3>
            <p class="cl-plan__period">{{ plan.period }}</p>
            <p class="cl-plan__text">{{ plan.text }}</p>
            <ul class="cl-plan__features">
              <li v-for="(f, j) in plan.features" :key="j">
                <q-icon name="check" size="18px" /> {{ f }}
              </li>
            </ul>
          </article>
        </div>
      </div>
    </section>

    <!-- 7. Subscribe : 3D 멤버십 카드 -->
    <section id="subscribe" class="cl-snap cl-section cl-sub" data-section>
      <div class="cl-container cl-sub__grid">
        <div class="cl-sub__copy">
          <p class="cl-eyebrow cl-reveal" style="--i: 0">{{ t('consulting.subscribe.eyebrow') }}</p>
          <h2 class="cl-section__title cl-sub__title cl-reveal" style="--i: 1">{{ t('consulting.subscribe.title') }}</h2>
          <p class="cl-section__subtitle cl-reveal" style="--i: 2">{{ t('consulting.subscribe.subtitle') }}</p>
          <ul class="cl-sub__features">
            <li v-for="(f, i) in subFeatures" :key="i" class="cl-reveal cl-reveal--left" :style="{ '--i': 3 + i }">
              <q-icon name="check_circle" size="20px" /> {{ f }}
            </li>
          </ul>
        </div>

        <div class="cl-sub__stage cl-reveal cl-reveal--3d" style="--i: 2">
          <article class="cl-member cl-tilt" @pointermove="onTilt" @pointerleave="onTiltLeave">
            <span class="cl-member__shine" />
            <div class="cl-member__top">
              <span class="cl-member__brand">Voyagerss</span>
              <span class="cl-member__chip" />
            </div>
            <p class="cl-member__plan">{{ t('consulting.subscribe.planName') }}</p>
            <p class="cl-member__price">
              <span class="cl-member__amount">{{ subPrice }}</span>
              <span class="cl-member__period">/ {{ t('consulting.subscribe.period') }}</span>
            </p>
            <p class="cl-member__note">{{ t('consulting.subscribe.priceNote', { monthly: subMonthly }) }}</p>
            <button
              v-if="membershipReady"
              type="button"
              class="cl-btn cl-btn--light cl-member__cta"
              :disabled="checkoutBusy !== null"
              data-test="checkout-membership"
              @click="startCheckout('MEMBERSHIP')"
            >
              {{ t('consulting.subscribe.button') }}
            </button>
            <a v-else-if="subscribeHref" :href="subscribeHref" class="cl-btn cl-btn--light cl-member__cta">{{ t('consulting.subscribe.button') }}</a>
          </article>
          <p v-if="membershipReady && trialDays" class="cl-sub__renew" data-test="membership-trial">{{ t('consulting.checkout.trialNote', { days: trialDays }) }}</p>
          <p v-if="membershipReady" class="cl-sub__renew">{{ t('consulting.checkout.renewNote') }}</p>
          <i18n-t keypath="consulting.checkout.agree" tag="p" class="cl-agree" v-if="membershipReady">
            <template #terms><router-link to="/legal/terms">{{ t('consulting.legal.terms.title') }}</router-link></template>
            <template #refund><router-link to="/legal/refund">{{ t('consulting.legal.refund.title') }}</router-link></template>
          </i18n-t>
          <router-link v-if="isLoggedIn" to="/account/billing" class="cl-sub__manage">{{ t('consulting.checkout.manage') }}</router-link>
        </div>
      </div>
    </section>

    <!-- 8. FAQ : 2D 플로팅 오브 -->
    <section id="faq" class="cl-snap cl-section cl-section--alt cl-faq-section" data-section>
      <span class="cl-orb cl-orb--a" aria-hidden="true" />
      <span class="cl-orb cl-orb--b" aria-hidden="true" />
      <div class="cl-container cl-container--narrow">
        <header class="cl-section__header">
          <h2 class="cl-section__title cl-reveal" style="--i: 0">{{ t('consulting.faq.title') }}</h2>
        </header>
        <details v-for="(item, i) in faqs" :key="i" class="cl-faq cl-reveal cl-reveal--left" :style="{ '--i': 1 + i }">
          <summary class="cl-faq__q">{{ item.q }}</summary>
          <p class="cl-faq__a">{{ item.a }}</p>
        </details>
      </div>
    </section>

    <!-- 9. CTA + Footer : 3D 자이로 링 -->
    <section id="contact" class="cl-snap cl-cta" data-section>
      <div class="cl-gyro" aria-hidden="true">
        <span class="cl-gyro__ring cl-gyro__ring--1" />
        <span class="cl-gyro__ring cl-gyro__ring--2" />
        <span class="cl-gyro__ring cl-gyro__ring--3" />
        <span class="cl-gyro__core" />
      </div>
      <div class="cl-cta__body">
        <h2 class="cl-cta__title cl-reveal" style="--i: 0">{{ t('consulting.cta.title') }}</h2>
        <p class="cl-cta__subtitle cl-reveal" style="--i: 1">{{ t('consulting.cta.subtitle') }}</p>
        <router-link to="/consulting/documents" class="cl-btn cl-btn--light cl-reveal" style="--i: 2">{{ t('consulting.cta.button') }}</router-link>
        <p v-if="mailtoHref" class="cl-cta__email cl-reveal" style="--i: 3">
          <a :href="mailtoHref">{{ contactEmail }}</a>
        </p>
      </div>
      <ConsultingFooter />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { Cookies, useQuasar } from 'quasar'
import { useUserStore } from '@/stores/common/store_user'
import { createCheckout, fetchPrices, MAX_HOURS, type CheckoutProduct, type ProductPrice } from '@/api/consulting/consulting-payment-api'
import { openPaddleCheckout } from '@/utils/paddle'
import { useAppConfigStore } from '@/stores/common/store_app_config'
import { resolveMessages } from '@/utils/i18n-resolve'
import NeuralGlobe from '@/components/landing/NeuralGlobe.vue'
import ConsultingHeader from '@/components/landing/ConsultingHeader.vue'
import ConsultingFooter from '@/components/landing/ConsultingFooter.vue'
import { useSectionWheel } from '@/composables/useSectionWheel'

interface Stat { value: string; label: string }
interface Service { icon: string; title: string; text: string }
interface Step { title: string; text: string }
interface Plan { name: string; period: string; text: string; features: string[] }
interface Faq { q: string; a: string }

// DB(workschd.system_config, category='frontend')에서 관리 — 비어 있으면 이메일 CTA 숨김
const CONTACT_EMAIL_KEY = 'CONSULTING_CONTACT_EMAIL'
// 가격은 product_price(module=consulting)에서 조회 — 조회 실패 시 기본값(USD) 표시, 결제 버튼 숨김
const DEFAULT_SUB_PRICE_USD = 20
const DEFAULT_HOURLY_RATE_USD = 40
const FEATURED_PLAN = 1
const SECTION_IDS = ['top', 'problem', 'services', 'process', 'audience', 'engagement', 'subscribe', 'faq', 'contact'] as const
const SNAP_ROOT_CLASS = 'cl-snap-root'

const { t, tm, rt, locale } = useI18n()

const route = useRoute()
const resolve = <T>(key: string) => resolveMessages<T[]>(tm, rt, key)

const stats = computed(() => resolve<Stat>('consulting.stats'))
const problems = computed(() => resolve<Service>('consulting.problem.items'))
const services = computed(() => resolve<Service>('consulting.services.items'))
const audience = computed(() => resolve<string>('consulting.audience.items'))
const steps = computed(() => resolve<Step>('consulting.process.steps'))
const plans = computed(() => resolve<Plan>('consulting.engagement.items'))
const faqs = computed(() => resolve<Faq>('consulting.faq.items'))

const appConfig = useAppConfigStore()
const contactEmail = computed(() => appConfig.get(CONTACT_EMAIL_KEY).trim())
const mailtoHref = computed(() =>
  contactEmail.value
    ? `mailto:${contactEmail.value}?subject=${encodeURIComponent(t('consulting.cta.mailSubject'))}`
    : ''
)

const prices = ref<ProductPrice[]>([])
const priceRow = (code: CheckoutProduct) => prices.value.find((p) => p.productCode === code && p.currency === 'USD')
const priceOf = (code: CheckoutProduct, fallback: number) => {
  const amount = priceRow(code)?.amount
  return amount && amount > 0 ? amount / 100 : fallback
}
const hourlyRateUsd = computed(() => priceOf('HOURLY', DEFAULT_HOURLY_RATE_USD))

const subFeatures = computed(() => resolve<string>('consulting.subscribe.features'))
const subPriceUsd = computed(() => priceOf('MEMBERSHIP', DEFAULT_SUB_PRICE_USD))
const trialDays = computed(() => priceRow('MEMBERSHIP')?.trialDays ?? 0)
const formatUsd = (v: number, digits = 0) =>
  new Intl.NumberFormat(locale.value, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)
const subPrice = computed(() => formatUsd(subPriceUsd.value, Number.isInteger(subPriceUsd.value) ? 0 : 2))
const hourlyRate = computed(() => formatUsd(hourlyRateUsd.value, Number.isInteger(hourlyRateUsd.value) ? 0 : 2))
const subMonthly = computed(() => formatUsd(subPriceUsd.value / 12, 2))
// ─── 결제 (Paddle) — 토큰/price ID 가 없으면 이메일 문의로 대체 ─────────
const userStore = useUserStore()
const router = useRouter()
const $q = useQuasar()
const paddleToken = computed(() => appConfig.get('PADDLE_CLIENT_TOKEN').trim())
const membershipReady = computed(() => !!paddleToken.value && !!priceRow('MEMBERSHIP')?.ready)
const hourlyReady = computed(() => !!paddleToken.value && !!priceRow('HOURLY')?.ready)
const isLoggedIn = computed(() => Boolean(userStore.accessToken || Cookies.get('accessToken')))
const clampHours = (v: unknown) => Math.min(MAX_HOURS, Math.max(1, Math.round(Number(v) || 1)))
const hours = ref(1)
const hoursTotal = computed(() => formatUsd(hourlyRateUsd.value * clampHours(hours.value), 0))
const checkoutBusy = ref<CheckoutProduct | null>(null)

async function startCheckout(product: CheckoutProduct) {
  const qty = clampHours(hours.value)
  if (!isLoggedIn.value) {
    const back = product === 'HOURLY' ? `/?checkout=HOURLY&hours=${qty}#engagement` : '/?checkout=MEMBERSHIP#subscribe'
    $q.notify({ type: 'info', message: t('consulting.checkout.loginRequired') })
    router.push({ path: '/login', query: { redirect: back } })
    return
  }
  checkoutBusy.value = product
  try {
    const { transactionId } = await createCheckout(product, product === 'HOURLY' ? qty : undefined)
    await openPaddleCheckout({
      token: paddleToken.value,
      env: appConfig.get('PADDLE_ENV', 'sandbox'),
      transactionId,
      email: userStore.user.email ?? Cookies.get('email') ?? undefined,
      locale: locale.value,
      onCompleted: () => $q.notify({ type: 'positive', message: t('consulting.checkout.success') }),
    })
  } catch (e: any) {
    $q.notify({ type: 'negative', message: e?.response?.data?.message || t('consulting.checkout.error') })
  } finally {
    checkoutBusy.value = null
  }
}

/** 로그인 후 `/?checkout=HOURLY&hours=3` 으로 돌아오면 결제창을 이어서 연다 */
function resumeCheckout() {
  const product = route.query.checkout
  if ((product !== 'MEMBERSHIP' && product !== 'HOURLY') || !isLoggedIn.value) return
  hours.value = clampHours(route.query.hours)
  router.replace({ path: route.path, hash: route.hash })
  if (product === 'MEMBERSHIP' ? membershipReady.value : hourlyReady.value) startCheckout(product)
}

const subscribeHref = computed(() =>
  contactEmail.value
    ? `mailto:${contactEmail.value}?subject=${encodeURIComponent(`${t('consulting.subscribe.mailSubject')} (${subPrice.value} / ${t('consulting.subscribe.period')})`)}`
    : ''
)

// ─── 섹션 스냅 / 활성화 ─────────────────────────────
const pageRef = ref<HTMLElement | null>(null)
const activeIndex = ref(0)
useSectionWheel(pageRef, '[data-section]')

let revealObserver: IntersectionObserver | null = null
let activeObserver: IntersectionObserver | null = null

function goTo(id: string, behavior: ScrollBehavior = 'smooth') {
  document.getElementById(id)?.scrollIntoView({ behavior, block: 'start' })
}

// ─── 3D 틸트 카드 ───────────────────────────────────
function onTilt(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  const el = e.currentTarget as HTMLElement
  const r = el.getBoundingClientRect()
  const px = (e.clientX - r.left) / r.width
  const py = (e.clientY - r.top) / r.height
  el.style.setProperty('--rx', `${(0.5 - py) * 14}deg`)
  el.style.setProperty('--ry', `${(px - 0.5) * 14}deg`)
  el.style.setProperty('--gx', `${px * 100}%`)
  el.style.setProperty('--gy', `${py * 100}%`)
}

// ─── 히어로 패럴랙스 (마우스 위치에 따라 글로브/본문이 반대로 이동) ──
const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function onHeroMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || reduceMotion) return
  const el = e.currentTarget as HTMLElement
  el.style.setProperty('--mx', (e.clientX / window.innerWidth - 0.5).toFixed(3))
  el.style.setProperty('--my', (e.clientY / window.innerHeight - 0.5).toFixed(3))
}

function onHeroLeave(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  el.style.setProperty('--mx', '0')
  el.style.setProperty('--my', '0')
}

function onTiltLeave(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  el.style.setProperty('--rx', '0deg')
  el.style.setProperty('--ry', '0deg')
}

onMounted(() => {
  document.documentElement.classList.add(SNAP_ROOT_CLASS)

  const sections = pageRef.value?.querySelectorAll<HTMLElement>('[data-section]') ?? []

  // 모션 재생: 섹션 상단이 화면 75% 지점에 들어오면 시작, 화면을 완전히 벗어나면 리셋
  revealObserver = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.target.classList.toggle('is-active', e.isIntersecting)),
    { rootMargin: '0px 0px -25% 0px', threshold: 0 }
  )
  // 현재 섹션(인디케이터): 화면 중앙선을 지나는 섹션 — 키가 큰 섹션에도 동작
  activeObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return
        const idx = SECTION_IDS.indexOf(e.target.id as (typeof SECTION_IDS)[number])
        if (idx >= 0) activeIndex.value = idx
      })
    },
    { rootMargin: '-50% 0px -50% 0px', threshold: 0 }
  )
  sections.forEach((s) => {
    revealObserver?.observe(s)
    activeObserver?.observe(s)
  })

  // 다른 페이지에서 `/#services` 등으로 들어온 경우 해당 섹션으로 이동
  const hashId = route.hash.replace('#', '')
  if (hashId) requestAnimationFrame(() => goTo(hashId, 'instant'))
  fetchPrices()
    .then((list) => { prices.value = list })
    .catch(() => { prices.value = [] })
    .finally(resumeCheckout)
})

onUnmounted(() => {
  document.documentElement.classList.remove(SNAP_ROOT_CLASS)
  revealObserver?.disconnect()
  activeObserver?.disconnect()
})
</script>
