<template>
  <div class="cl-page cd-page">
    <ConsultingHeader scrolled />

    <section class="cd-hero">
      <div class="cl-container">
        <h1 class="cd-hero__title">{{ t('subscription.title') }}</h1>
      </div>
    </section>

    <section class="cl-container page-sub">
      <div class="page-sub__plans">
        <article
          v-for="plan in plans"
          :key="plan.type"
          class="page-sub__plan"
          :class="{ 'is-current': planType === plan.type }"
        >
          <header class="page-sub__plan-head">
            <div>
              <p class="page-sub__plan-name">{{ plan.name }}</p>
              <p class="page-sub__plan-price">
                <span>${{ plan.price }}</span>
              </p>
            </div>
            <button
              type="button"
              class="cl-btn"
              :class="planType === plan.type ? 'cl-btn--outline' : 'cl-btn--primary'"
              :disabled="planType === plan.type"
              @click="subscribe(plan.type)"
            >
              {{ planType === plan.type ? t('subscription.currentPlan') : t('subscription.choose') }}
            </button>
          </header>
          <p class="page-sub__plan-desc">{{ plan.description }}</p>
        </article>
      </div>

      <div class="page-sub__included">
        <h2 class="page-sub__features-title">{{ t('subscription.allAccountsIncluded') }}</h2>
        <ul class="page-sub__features">
          <li v-for="(featureKey, index) in featureKeys" :key="index">
            <q-icon name="check" size="18px" />
            {{ t(`subscription.features.${featureKey}`) }}
          </li>
        </ul>
      </div>
    </section>

    <ConsultingFooter />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import ConsultingHeader from '@/components/landing/ConsultingHeader.vue'
import ConsultingFooter from '@/components/landing/ConsultingFooter.vue'
import apiSubscription from '@/api/account/api-subscription'

const $q = useQuasar()
const { t } = useI18n()
const planType = ref<string | null>(null)

const featureKeys = [
  'oneUser', 'basicSupport', 'mainFeatures', 'regularUpdates',
  'communityAccess', 'emailSupport', 'apiAccess', 'developerTools'
]

const plans = computed(() => [
  { type: 'premium', name: 'PREMIUM', price: 150, description: t('subscription.plans.premium.description') },
  { type: 'basic', name: 'BASIC', price: 100, description: t('subscription.plans.basic.description') },
  { type: 'starter', name: 'STARTER', price: 50, description: t('subscription.plans.starter.description') },
  { type: 'small', name: 'SMALL', price: 10, description: t('subscription.plans.small.description') }
])

onMounted(async () => {
  try {
    const response = await apiSubscription.getCurrentPlan()
    planType.value = response.data.planType
  } catch (error) {
    console.error('Error fetching current plan:', error)
  }
})

async function subscribe(plan: string) {
  try {
    await apiSubscription.subscribe(plan)
    planType.value = plan
    $q.notify({ type: 'positive', message: t('subscription.notifySuccess', { plan }), position: 'bottom' })
  } catch (error) {
    $q.notify({ type: 'negative', message: t('subscription.notifyError'), position: 'bottom' })
  }
}
</script>
