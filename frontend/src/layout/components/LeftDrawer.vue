<template>
  <!-- Mobile Overlay -->
  <div v-if="sidebarOpen && isMobile" class="mobile-overlay" @click="closeSidebar" />

  <!-- Sidebar Navigation -->
  <aside :class="['sidebar', { open: sidebarOpen }]">
    <div class="sidebar-header">
      <div class="logo-wrapper">
        <div class="logo-icon">
          <span>V</span>
        </div>
        <div class="logo-text">
          <h1>{{ t('layout.brandName') }}</h1>
          <span class="logo-badge">{{ t('layout.enterprise') }}</span>
        </div>
      </div>
      <q-btn flat round dense icon="close" class="close-btn" @click="closeSidebar" />
    </div>

    <q-scroll-area class="sidebar-nav-wrapper">
      <nav class="sidebar-nav">
        <div class="nav-section-label">{{ t('consulting.nav.menu') }}</div>
        <q-item
          clickable
          v-ripple
          class="nav-item"
          :class="{ 'nav-item--active': route.path === '/' && !route.hash }"
          data-testid="sidebar-consulting-home"
          @click="goConsultingHome"
        >
          <q-item-section>{{ t('consulting.nav.home') }}</q-item-section>
        </q-item>
        <q-item
          v-for="id in consultingSectionLinks"
          :key="id"
          clickable
          v-ripple
          class="nav-item"
          :class="{ 'nav-item--active': route.path === '/' && route.hash === `#${id}` }"
          :data-testid="`sidebar-consulting-${id}`"
          @click="goConsultingSection(id)"
        >
          <q-item-section>{{ t(`consulting.nav.${id}`) }}</q-item-section>
        </q-item>
        <q-item
          clickable
          v-ripple
          class="nav-item"
          :class="{ 'nav-item--active': route.path === '/consulting/documents' }"
          to="/consulting/documents"
          data-testid="sidebar-consulting-documents"
          @click="closeSidebarIfMobile"
        >
          <q-item-section>{{ t('consulting.nav.documents') }}</q-item-section>
        </q-item>
        <q-item
          clickable
          v-ripple
          class="nav-item"
          :class="{ 'nav-item--active': route.path === '/portfolio' }"
          to="/portfolio"
          data-testid="sidebar-consulting-portfolio"
          @click="closeSidebarIfMobile"
        >
          <q-item-section>{{ t('consulting.nav.portfolio') }}</q-item-section>
        </q-item>
        <q-item
          clickable
          v-ripple
          class="nav-item"
          :class="{ 'nav-item--active': route.path === '/about' }"
          to="/about"
          data-testid="sidebar-consulting-about"
          @click="closeSidebarIfMobile"
        >
          <q-item-section>{{ t('consulting.nav.about') }}</q-item-section>
        </q-item>
        <q-item
          clickable
          v-ripple
          class="nav-item"
          :class="{ 'nav-item--active': route.path.startsWith('/workschd') }"
          to="/workschd"
          data-testid="sidebar-consulting-platform"
          @click="closeSidebarIfMobile"
        >
          <q-item-section>{{ t('consulting.nav.platform') }}</q-item-section>
        </q-item>
        <q-item
          clickable
          v-ripple
          class="nav-item"
          :to="accountLink.to"
          data-testid="sidebar-consulting-account"
          @click="closeSidebarIfMobile"
        >
          <q-item-section>{{ accountLink.label }}</q-item-section>
        </q-item>
        <q-item
          v-for="legal in consultingLegalLinks"
          :key="legal.to"
          clickable
          v-ripple
          class="nav-item"
          :class="{ 'nav-item--active': route.path === legal.to }"
          :to="legal.to"
          :data-testid="legal.testId"
          @click="closeSidebarIfMobile"
        >
          <q-item-section>{{ t(legal.labelKey) }}</q-item-section>
        </q-item>
        <q-item
          v-if="mailtoHref"
          clickable
          v-ripple
          class="nav-item"
          tag="a"
          :href="mailtoHref"
          data-testid="sidebar-consulting-contact"
          @click="closeSidebarIfMobile"
        >
          <q-item-section>{{ t('consulting.nav.contact') }}</q-item-section>
        </q-item>
        <q-item class="nav-item nav-item--locale">
          <q-item-section>
            <q-select
              :model-value="locale"
              :options="localeOptions"
              dense
              outlined
              emit-value
              map-options
              :aria-label="t('consulting.language')"
              data-testid="sidebar-consulting-language"
              @update:model-value="onLocaleChange"
            />
          </q-item-section>
        </q-item>
        <div class="nav-divider" />

        <!-- Common Section -->
        <template v-if="commonFilteredRoutes.length">
          <div class="nav-section-label">{{ t('layout.platform') }}</div>
          <sidebar-item
            v-for="route in commonFilteredRoutes"
            :key="route.path"
            :item="route"
            :base-path="route.path"
          />
          <div class="nav-divider" />
        </template>

        <!-- Project Sections — all collapsible -->
        <q-expansion-item
          v-for="proj in projectSections"
          :key="proj.key"
          :model-value="isProjectOpen(proj.key)"
          :header-class="['nav-project-header', { 'nav-project-header--active': currentProject === proj.key }]"
          expand-icon-class="nav-project-expand"
          dense
          @update:model-value="(open) => setProjectOpen(proj.key, open)"
        >
          <template #header>
            <q-item-section avatar>
              <q-icon :name="proj.icon" size="18px" />
            </q-item-section>
            <q-item-section>
              <span class="nav-project-label">{{ proj.label }}</span>
            </q-item-section>
          </template>

          <div class="nav-project-children" @click.stop>
            <template v-if="hasSurfaceGroups(proj.children)">
              <sidebar-item
                v-for="child in unsurfacedChildren(proj.children)"
                :key="child.path"
                :item="child"
                :base-path="resolveSectionPath(proj.basePath, child.path)"
              />
              <div v-if="surfaceChildren(proj.children, 'worker').length" class="nav-surface-group">
                <div class="nav-surface-label">{{ t('routes.prefixWorker') }}</div>
                <sidebar-item
                  v-for="child in surfaceChildren(proj.children, 'worker')"
                  :key="child.path"
                  :item="child"
                  :base-path="resolveSectionPath(proj.basePath, child.path)"
                />
              </div>
              <div v-if="surfaceChildren(proj.children, 'admin').length" class="nav-surface-group">
                <div class="nav-surface-label">{{ t('routes.prefixAdmin') }}</div>
                <sidebar-item
                  v-for="child in surfaceChildren(proj.children, 'admin')"
                  :key="child.path"
                  :item="child"
                  :base-path="resolveSectionPath(proj.basePath, child.path)"
                />
              </div>
            </template>
            <template v-else>
              <sidebar-item
                v-for="child in proj.children"
                :key="child.path"
                :item="child"
                :base-path="resolveSectionPath(proj.basePath, child.path)"
              />
            </template>
          </div>
        </q-expansion-item>
      </nav>
    </q-scroll-area>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';
import { useI18n } from 'vue-i18n'
import { useLayoutStore } from '@/stores/common/store_layout'
import { useUserStore } from '@/stores/common/store_user'
import { storeToRefs } from 'pinia'
import { useRouter, useRoute } from 'vue-router'
import Cookies from 'js-cookie'
import { loadLanaguageAsync } from '@/locales/i18n'
import { useAppConfigStore } from '@/stores/common/store_app_config'
import * as moduleAccess from '@/utils/module-access'
import SidebarItem from './SidebarItem.vue'

const { t, locale } = useI18n()
const appConfig = useAppConfigStore()
const layoutStore = useLayoutStore()
const userStore = useUserStore()
const { drawerLeft } = storeToRefs(layoutStore)
const router = useRouter()
const route = useRoute()

const sidebarOpen = ref(drawerLeft.value)
const isMobile = ref(window.innerWidth < 1024)

const consultingSectionLinks = ['services', 'process', 'engagement', 'subscribe', 'faq'] as const
const consultingLegalLinks = [
  { to: '/legal/terms', labelKey: 'consulting.legal.terms.title', testId: 'sidebar-consulting-legal-terms' },
  { to: '/legal/refund', labelKey: 'consulting.legal.refund.title', testId: 'sidebar-consulting-legal-refund' },
  { to: '/legal/privacy', labelKey: 'consulting.legal.privacy.title', testId: 'sidebar-consulting-legal-privacy' },
] as const
const localeOptions = [
  { value: 'ko', label: '한국어' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
]

const isLoggedIn = computed(() => Boolean(userStore.accessToken || Cookies.get('accessToken')))
const accountLink = computed(() =>
  isLoggedIn.value
    ? { to: '/workschd', label: t('consulting.nav.myPlatform') }
    : { to: { path: '/login', query: { redirect: '/workschd' } }, label: t('consulting.nav.login') }
)
const mailtoHref = computed(() => {
  const email = appConfig.get('CONSULTING_CONTACT_EMAIL').trim()
  return email ? `mailto:${email}?subject=${encodeURIComponent(t('consulting.cta.mailSubject'))}` : ''
})

function closeSidebarIfMobile() {
  if (isMobile.value) closeSidebar()
}

function goConsultingHome() {
  closeSidebarIfMobile()
  if (route.path === '/') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (route.hash) void router.replace({ path: '/', hash: '' })
    return
  }
  void router.push('/')
}

function goConsultingSection(id: string) {
  closeSidebarIfMobile()
  if (route.path === '/') {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (route.hash !== `#${id}`) void router.replace({ path: '/', hash: `#${id}` })
    return
  }
  void router.push({ path: '/', hash: `#${id}` })
}

function onLocaleChange(next: string) {
  void loadLanaguageAsync(next, true)
}

const currentProject = computed(() => {
  const path = route.path
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin'
  if (path.startsWith('/aviation')) return 'aviation'
  if (path.startsWith('/workschd')) return 'workschd'
  if (path.startsWith('/aipr')) return 'aipr'
  if (path.startsWith('/vision')) return 'vision'
  if (path.startsWith('/invest')) return 'invest'
  return null
})

const projectOpen = ref<Record<string, boolean>>({})

function isProjectOpen(key: string) {
  if (key in projectOpen.value) return projectOpen.value[key]
  return currentProject.value === key
}

function setProjectOpen(key: string, open: boolean) {
  projectOpen.value = { ...projectOpen.value, [key]: open }
}

watch(currentProject, (key) => {
  if (key) setProjectOpen(key, true)
}, { immediate: true })

interface ProjectSection {
  key: string
  label: string
  icon: string
  basePath: string
  children: any[]
}

function accessUser() {
  return {
    isWorker: userStore.isWorker,
    rbacProfile: userStore.rbacProfile,
  }
}

function canAccessModule(moduleCode: string): boolean {
  return moduleAccess.canAccessModule(accessUser(), moduleCode)
}

const projectSections = computed<ProjectSection[]>(() => {
  const allRoutes = [...router.options.routes]
  const projectMeta: Record<string, { labelKey: string; icon: string }> = {
    admin:     { labelKey: 'modules.admin',    icon: 'admin_panel_settings' },
    aviation:  { labelKey: 'modules.aviation', icon: 'flight'           },
    workschd:  { labelKey: 'modules.workschd', icon: 'business_center'  },
    aipr:      { labelKey: 'modules.aipr',     icon: 'settings_suggest' },
    vision:    { labelKey: 'modules.vision',   icon: 'visibility'       },
    invest:    { labelKey: 'modules.invest',   icon: 'show_chart'       },
  }

  const sections: ProjectSection[] = []

  const isAdmin = Boolean(userStore.user?.accountRoles?.some((ar: any) => ar.roleType === 'ADMIN'))

  for (const r of allRoutes) {
    const project = (r.meta as any)?.project as string | undefined
    const allowed = project === 'admin'
      ? Boolean(userStore.rbacProfile?.isSuperAdmin || isAdmin)
      : project && canAccessModule(project)
    if (project && projectMeta[project] && allowed) {
      const info = projectMeta[project]
      const visibleChildren = (r.children || []).filter((child: any) => {
        if (child.hidden || child.meta?.hidden) return false
        if (child.path === '' && child.redirect) return false
        if (userStore.isWorker && !moduleAccess.showFullModuleChildren(accessUser(), project)) {
          return Boolean(child.meta?.workerNav)
        }
        if (child.meta?.ownerPermission && !userStore.rbacProfile?.isSuperAdmin) {
          if (!userStore.rbacProfile?.permissions?.includes(child.meta.ownerPermission)) return false
        }
        if (child.meta?.roles?.length && !userStore.rbacProfile?.isSuperAdmin) {
          if (!userStore.user?.accountRoles) return false
          const hasRole = child.meta.roles.some((role: string) =>
            userStore.user.accountRoles.some((ar: any) => ar.roleType === role)
          )
          if (!hasRole) return false
        }
        if (child.meta?.superAdminOnly && !userStore.rbacProfile?.isSuperAdmin) return false
        return true
      })
      if (visibleChildren.length === 0) continue
      sections.push({
        key: project,
        label: t(info.labelKey),
        icon: info.icon,
        basePath: r.path as string,
        children: visibleChildren,
      })
    }
  }

  return sections
})

const commonFilteredRoutes = computed(() => {
  const allRoutes = [...router.options.routes]
  const excludedNames = [
    'PrivacyPolicy', 'Terms', 'login', 'redirect', 'Signup',
    'AccountProfile', 'AccountSchedule', 'Unauthorized', 'Forbidden',
    'NotFound', 'Aviation', 'Workschd', 'WorkschdLogin',
    'Aipr', 'Vision', 'Invest', 'AuthCallback', 'Dashboard'
  ]

  return allRoutes.filter((r: any) => {
    if (userStore.isWorker) return false
    if (excludedNames.includes(r.name as string)) return false
    if (r.hidden || r.meta?.hidden) return false
    if (r.meta?.project) return false
    if (r.meta?.superAdminOnly && !userStore.rbacProfile?.isSuperAdmin) return false
    return true
  })
})

function resolveSectionPath(basePath: string, childPath: string) {
  if (childPath.startsWith('/')) return childPath
  const base = basePath.endsWith('/') ? basePath : basePath + '/'
  return (base + childPath).replace(/\/+/g, '/')
}

function surfaceChildren(children: any[], surface: 'admin' | 'worker') {
  return children.filter((child) => child.meta?.surface === surface)
}

function unsurfacedChildren(children: any[]) {
  return children.filter((child) => !child.meta?.surface)
}

function hasSurfaceGroups(children: any[]) {
  const worker = surfaceChildren(children, 'worker')
  const admin = surfaceChildren(children, 'admin')
  return worker.length > 0 && admin.length > 0
}

const handleResize = () => {
  isMobile.value = window.innerWidth < 1024
}

const closeSidebar = () => {
  sidebarOpen.value = false
  layoutStore.setLeftDrawer(false)
}

const unwatchDrawer = layoutStore.$subscribe(() => {
  sidebarOpen.value = drawerLeft.value
})

onMounted(() => {
  window.addEventListener('resize', handleResize)
  if (window.innerWidth >= 1024) layoutStore.setLeftDrawer(true)
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  unwatchDrawer()
})

defineExpose({
  toggle: () => {
    sidebarOpen.value = !sidebarOpen.value
    layoutStore.setLeftDrawer(sidebarOpen.value)
  }
})
</script>

<style scoped lang="scss">
// Project section header inside q-expansion-item
:deep(.nav-project-header) {
  color: var(--voy-sidebar-text-muted);
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 8px;
  transition: color var(--voy-transition-fast, 150ms);

  &:hover {
    background: var(--voy-sidebar-hover-bg);
    color: rgba(255, 255, 255, 0.7);
  }

  &.nav-project-header--active {
    color: rgba(255, 255, 255, 0.9);
  }

  .q-icon {
    color: inherit;
  }
}

:deep(.nav-project-expand) {
  color: var(--voy-sidebar-text-muted) !important;
  font-size: 16px !important;
}

.nav-project-label {
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.nav-project-children {
  padding-left: 8px;
}

.nav-surface-group {
  margin-bottom: 4px;
}

.nav-surface-label {
  padding: 4px 12px 2px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--voy-sidebar-text-muted, rgba(255, 255, 255, 0.45));
}

.nav-divider {
  height: 1px;
  background: var(--voy-sidebar-section-border);
  margin: 8px 12px;
}

.nav-section-label {
  padding: 4px 12px 6px;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--voy-sidebar-text-muted, rgba(255, 255, 255, 0.45));
}

.nav-item--locale {
  padding-top: 8px;
}
</style>
