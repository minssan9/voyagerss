<template>
  <q-page class="lp-page">
    <div class="lp-container">
      <section class="lp-hero">
        <span class="lp-badge lp-tone--blue">
          <q-icon name="apps" size="14px" />
          {{ t('landing.hero.title') }}
        </span>
        <h1 class="lp-title">{{ t('home.titleLine1') }}<br>{{ t('home.titleLine2') }}</h1>
        <p class="lp-subtitle">{{ t('home.subtitleLine1') }}<br>{{ t('home.subtitleLine2') }}</p>
        <div class="lp-actions">
          <q-btn
            v-if="taskCta"
            class="lp-btn-primary"
            :label="taskCta.label"
            no-caps
            unelevated
            @click="router.push(taskCta.to)"
          />
          <q-btn
            v-if="canSeeFuneral"
            class="lp-btn-secondary"
            :label="t('home.cta.funeralBoard')"
            no-caps
            outline
            @click="router.push({ name: 'FuneralBoard' })"
          />
        </div>
      </section>

      <WorkschdScopeBar v-if="hasWorkschd" class="q-mb-md" />

      <div class="lp-nav-grid q-mb-lg">
        <div
          class="lp-nav-card"
          v-for="mod in visibleModules"
          :key="mod.code"
          @click="router.push(mod.path)"
        >
          <div class="lp-nav-card__icon lp-tone--blue">
            <q-icon :name="mod.icon" size="24px" />
          </div>
          <div class="lp-nav-card__title">{{ mod.title }}</div>
          <div class="lp-nav-card__desc">{{ mod.description }}</div>
          <q-icon name="arrow_forward_ios" size="14px" class="lp-nav-card__arrow" />
        </div>
      </div>

      <template v-if="hasWorkschd">
        <div class="lp-stats">
          <div class="lp-stat">
            <div class="lp-stat__icon lp-tone--blue"><q-icon name="schedule" size="22px" /></div>
            <div class="lp-stat__value">{{ t('home.stats.automation.value') }}</div>
            <div class="lp-stat__label">{{ t('home.stats.automation.label') }}</div>
          </div>
          <div class="lp-stat">
            <div class="lp-stat__icon lp-tone--blue"><q-icon name="notifications_active" size="22px" /></div>
            <div class="lp-stat__value">{{ t('home.stats.realtime.value') }}</div>
            <div class="lp-stat__label">{{ t('home.stats.realtime.label') }}</div>
          </div>
          <div class="lp-stat">
            <div class="lp-stat__icon lp-tone--blue"><q-icon name="groups" size="22px" /></div>
            <div class="lp-stat__value">{{ t('home.stats.teamBased.value') }}</div>
            <div class="lp-stat__label">{{ t('home.stats.teamBased.label') }}</div>
          </div>
        </div>
        <div class="lp-nav-grid">
          <div class="lp-nav-card" v-for="nav in workschdNav" :key="nav.key" @click="router.push(nav.to)">
            <div class="lp-nav-card__icon" :class="nav.tone">
              <q-icon :name="nav.icon" size="24px" />
            </div>
            <div class="lp-nav-card__title">{{ t(`home.nav.${nav.key}.title`) }}</div>
            <div class="lp-nav-card__desc">{{ t(`home.nav.${nav.key}.desc`) }}</div>
            <q-icon name="arrow_forward_ios" size="14px" class="lp-nav-card__arrow" />
          </div>
        </div>
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useUserStore } from '@/stores/common/store_user'
import { MODULE_LANDING_PATHS } from '@/router/route-access'
import { canAccessModule } from '@/utils/module-access'
import WorkschdScopeBar from '@/modules/workschd/components/WorkschdScopeBar.vue'

const router = useRouter()
const { t } = useI18n()
const userStore = useUserStore()

const MODULE_CONFIG = [
  { code: 'workschd', icon: 'schedule', path: MODULE_LANDING_PATHS.workschd },
  { code: 'aviation', icon: 'flight', path: MODULE_LANDING_PATHS.aviation },
  { code: 'aipr', icon: 'settings_suggest', path: MODULE_LANDING_PATHS.aipr },
  { code: 'vision', icon: 'visibility', path: MODULE_LANDING_PATHS.vision },
] as const

const accessUser = computed(() => ({
  email: userStore.user?.email,
  isWorker: userStore.isWorker,
  rbacProfile: userStore.rbacProfile,
}))

const visibleModules = computed(() =>
  MODULE_CONFIG
    .filter((mod) => canAccessModule(accessUser.value, mod.code))
    .filter((mod) => {
      if (mod.code !== 'workschd' || isSuperAdmin.value) return true
      return ['platform_workschd', 'workschd_tasks', 'workschd_tasks_admin', 'workschd_funeral']
        .some((code) => permissions.value.includes(code))
    })
    .map((mod) => ({
      ...mod,
      title: t(`landing.products.modules.${mod.code}.title`),
      description: t(`landing.products.modules.${mod.code}.description`),
    })),
)

const permissions = computed(() => userStore.rbacProfile?.permissions ?? [])
const isSuperAdmin = computed(() => Boolean(userStore.rbacProfile?.isSuperAdmin))
const hasWorkschd = computed(() => canAccessModule(accessUser.value, 'workschd'))
const canManageTasks = computed(() => isSuperAdmin.value || permissions.value.includes('workschd_tasks_admin'))
const canSeeTasks = computed(() => isSuperAdmin.value || permissions.value.includes('workschd_tasks'))
const canSeeFuneral = computed(() => hasWorkschd.value && (isSuperAdmin.value || permissions.value.includes('workschd_funeral')))

const taskCta = computed(() => {
  if (canManageTasks.value) return { label: t('home.cta.taskManage'), to: { name: 'TaskManage' } }
  if (canSeeTasks.value) return { label: t('home.cta.myTasks'), to: { name: 'TaskListMobile' } }
  return null
})

const workschdNav = computed(() => {
  const items = []
  if (canManageTasks.value) {
    items.push({ key: 'task', to: { name: 'TaskManage' }, icon: 'assignment', tone: 'lp-tone--blue' })
  } else if (canSeeTasks.value) {
    items.push({ key: 'task', to: { name: 'TaskListMobile' }, icon: 'assignment', tone: 'lp-tone--blue' })
  }
  if (canManageTasks.value || userStore.isTeamLeader) {
    items.push({ key: 'team', to: { name: 'TeamManage' }, icon: 'group', tone: 'lp-tone--green' })
  }
  if (canSeeFuneral.value) {
    items.push({ key: 'funeral', to: { name: 'FuneralBoard' }, icon: 'dashboard', tone: 'lp-tone--amber' })
  }
  return items
})
</script>
