<template>
  <transition name="cl-menu">
    <div
      v-if="drawerRight"
      class="cl-menu app-right-menu"
      data-testid="right-sidebar"
      data-wheel-ignore
      @click.self="closeMenu"
    >
      <div class="cl-menu__panel" role="dialog" :aria-label="t('consulting.nav.menu')">
        <div class="cl-menu__group">
          <a
            href="/"
            class="cl-menu__link"
            :class="{ 'router-link-exact-active': route.path === '/' && !route.hash }"
            data-testid="sidebar-consulting-home"
            @click.prevent="goConsultingHome"
          >{{ t('consulting.nav.home') }}</a>
          <a
            v-for="id in consultingSectionLinks"
            :key="id"
            :href="`/#${id}`"
            class="cl-menu__link cl-menu__link--sub"
            :class="{ 'router-link-exact-active': route.path === '/' && route.hash === `#${id}` }"
            :data-testid="`sidebar-consulting-${id}`"
            @click.prevent="goConsultingSection(id)"
          >{{ t(`consulting.nav.${id}`) }}</a>
        </div>

        <div class="cl-menu__group">
          <router-link to="/consulting/documents" class="cl-menu__link" data-testid="sidebar-consulting-documents" @click="closeMenu">{{ t('consulting.nav.documents') }}</router-link>
          <router-link to="/portfolio" class="cl-menu__link" data-testid="sidebar-consulting-portfolio" @click="closeMenu">{{ t('consulting.nav.portfolio') }}</router-link>
          <router-link to="/about" class="cl-menu__link" data-testid="sidebar-consulting-about" @click="closeMenu">{{ t('consulting.nav.about') }}</router-link>
          <router-link to="/workschd" class="cl-menu__link" data-testid="sidebar-consulting-platform" @click="closeMenu">{{ t('consulting.nav.platform') }}</router-link>
          <router-link :to="accountLink.to" class="cl-menu__link" data-testid="sidebar-consulting-account" @click="closeMenu">{{ accountLink.label }}</router-link>
        </div>

        <div class="cl-menu__group cl-menu__group--muted">
          <router-link
            v-for="legal in consultingLegalLinks"
            :key="legal.to"
            :to="legal.to"
            class="cl-menu__link cl-menu__link--sub"
            :data-testid="legal.testId"
            @click="closeMenu"
          >{{ t(legal.labelKey) }}</router-link>
        </div>

        <a v-if="mailtoHref" :href="mailtoHref" class="cl-btn cl-btn--primary cl-menu__cta" data-testid="sidebar-consulting-contact" @click="closeMenu">{{ t('consulting.nav.contact') }}</a>

        <div v-if="inPageLinks.length" class="cl-menu__group">
          <div class="app-right-menu__label">{{ t('consulting.nav.menu') }}</div>
          <router-link
            v-for="item in inPageLinks"
            :key="item.to"
            :to="item.to"
            class="cl-menu__link cl-menu__link--sub"
            :data-testid="item.testId"
            @click="closeMenu"
          >{{ item.label }}</router-link>
        </div>

        <div v-if="commonFilteredRoutes.length" class="cl-menu__group">
          <div class="app-right-menu__label">{{ t('layout.platform') }}</div>
          <sidebar-item
            v-for="item in commonFilteredRoutes"
            :key="item.path"
            :item="item"
            :base-path="item.path"
          />
        </div>

        <div v-for="proj in projectSections" :key="proj.key" class="cl-menu__group">
          <button
            type="button"
            class="app-right-menu__project"
            :class="{ 'app-right-menu__project--active': currentProject === proj.key }"
            @click="setProjectOpen(proj.key, !isProjectOpen(proj.key))"
          >
            <span>{{ proj.label }}</span>
            <q-icon :name="isProjectOpen(proj.key) ? 'expand_less' : 'expand_more'" size="18px" />
          </button>
          <div v-if="isProjectOpen(proj.key)" class="app-right-menu__children">
            <template v-if="hasSurfaceGroups(proj.children)">
              <sidebar-item
                v-for="child in unsurfacedChildren(proj.children)"
                :key="child.path"
                :item="child"
                :base-path="resolveSectionPath(proj.basePath, child.path)"
              />
              <div v-if="surfaceChildren(proj.children, 'worker').length" class="app-right-menu__surface">
                <div class="app-right-menu__label">{{ t('routes.prefixWorker') }}</div>
                <sidebar-item
                  v-for="child in surfaceChildren(proj.children, 'worker')"
                  :key="child.path"
                  :item="child"
                  :base-path="resolveSectionPath(proj.basePath, child.path)"
                />
              </div>
              <div v-if="surfaceChildren(proj.children, 'admin').length" class="app-right-menu__surface">
                <div class="app-right-menu__label">{{ t('routes.prefixAdmin') }}</div>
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
        </div>

        <div class="cl-menu__group">
          <div class="app-right-menu__label">{{ t('common.drawer.account') }}</div>
          <div v-if="isLoggedIn" class="app-right-menu__user">
            <q-avatar size="22px">
              <img :src="userStore.user.profileImageUrl" alt="" />
            </q-avatar>
            <span>{{ userStore.user.username || t('common.drawer.guest') }}</span>
          </div>
          <router-link v-if="!isLoggedIn" :to="{ name: 'login' }" class="cl-menu__link" @click="closeMenu">{{ t('common.drawer.login') }}</router-link>
          <button v-else type="button" class="cl-menu__link app-right-menu__btn" @click="logout">{{ t('common.drawer.logout') }}</button>
          <router-link v-if="isLoggedIn" :to="{ name: 'AccountProfile' }" class="cl-menu__link" @click="closeMenu">{{ t('common.drawer.profile') }}</router-link>
        </div>

        <div class="cl-menu__group">
          <div class="app-right-menu__label">{{ t('common.settings') }}</div>
          <label class="app-right-menu__field">
            <span>{{ t('consulting.language') }}</span>
            <select
              class="cl-lang"
              :value="locale"
              :aria-label="t('consulting.language')"
              data-testid="sidebar-consulting-language"
              @change="onLocaleChange(($event.target as HTMLSelectElement).value)"
            >
              <option v-for="opt in languageOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </label>
          <button type="button" class="cl-menu__link app-right-menu__btn" @click="toggleDark">
            {{ $q.dark.isActive ? t('common.lightMode') : t('common.darkMode') }}
          </button>
        </div>

        <div class="cl-menu__group cl-menu__group--muted">
          <div class="app-right-menu__label">{{ t('common.drawer.system') }}</div>
          <button type="button" class="cl-menu__link cl-menu__link--sub app-right-menu__btn" @click="openHelp">{{ t('common.drawer.help') }}</button>
          <button type="button" class="cl-menu__link cl-menu__link--sub app-right-menu__btn" @click="openFeedback">{{ t('common.drawer.feedback') }}</button>
        </div>
      </div>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Cookies from 'js-cookie'
import { loadLanaguageAsync } from '@/locales/i18n'
import { useAppConfigStore } from '@/stores/common/store_app_config'
import { useLayoutStore } from '@/stores/common/store_layout'
import { useUserStore } from '@/stores/common/store_user'
import { useDarkMode } from '@/composables/useDarkMode'
import * as sidebarMenus from '@/utils/sidebar-menus'
import SidebarItem from './SidebarItem.vue'

const router = useRouter()
const route = useRoute()
const layoutStore = useLayoutStore()
const userStore = useUserStore()
const appConfig = useAppConfigStore()
const { drawerRight } = storeToRefs(layoutStore)
const $q = useQuasar()
const { locale, t } = useI18n()
const { toggleDark } = useDarkMode()

const consultingSectionLinks = ['services', 'process', 'engagement', 'subscribe', 'faq'] as const
const consultingLegalLinks = [
  { to: '/legal/terms', labelKey: 'consulting.legal.terms.title', testId: 'sidebar-consulting-legal-terms' },
  { to: '/legal/refund', labelKey: 'consulting.legal.refund.title', testId: 'sidebar-consulting-legal-refund' },
  { to: '/legal/privacy', labelKey: 'consulting.legal.privacy.title', testId: 'sidebar-consulting-legal-privacy' },
] as const

const languageOptions = computed(() => [
  { value: 'ko', label: t('common.language.korean') },
  { value: 'en', label: t('common.language.english') },
  { value: 'ja', label: t('common.language.japanese') },
])

const isLoggedIn = computed(() =>
  Boolean(userStore.user.accountId || userStore.user.identityUserId || userStore.accessToken || Cookies.get('accessToken')),
)

const accountLink = computed(() =>
  isLoggedIn.value
    ? { to: '/workschd', label: t('consulting.nav.myPlatform') }
    : { to: { path: '/login', query: { redirect: '/workschd' } }, label: t('consulting.nav.login') },
)

const mailtoHref = computed(() => {
  const email = appConfig.get('CONSULTING_CONTACT_EMAIL').trim()
  return email ? `mailto:${email}?subject=${encodeURIComponent(t('consulting.cta.mailSubject'))}` : ''
})

function closeMenu() {
  layoutStore.setRightDrawer(false)
}

function goConsultingHome() {
  closeMenu()
  if (route.path === '/') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    if (route.hash) void router.replace({ path: '/', hash: '' })
    return
  }
  void router.push('/')
}

function goConsultingSection(id: string) {
  closeMenu()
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

function sidebarUser(): sidebarMenus.SidebarAccessUser {
  return {
    isWorker: userStore.isWorker,
    rbacProfile: userStore.rbacProfile,
    user: userStore.user,
  }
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

const projectSections = computed<ProjectSection[]>(() => {
  const user = sidebarUser()
  const projectMeta: Record<string, { labelKey: string; icon: string }> = {
    admin: { labelKey: 'modules.admin', icon: 'admin_panel_settings' },
    aviation: { labelKey: 'modules.aviation', icon: 'flight' },
    workschd: { labelKey: 'modules.workschd', icon: 'business_center' },
    aipr: { labelKey: 'modules.aipr', icon: 'settings_suggest' },
    vision: { labelKey: 'modules.vision', icon: 'visibility' },
    invest: { labelKey: 'modules.invest', icon: 'show_chart' },
  }
  const sections: ProjectSection[] = []
  for (const r of router.options.routes) {
    const project = (r.meta as any)?.project as string | undefined
    if (!project || !projectMeta[project] || !sidebarMenus.canSeeProject(user, project)) continue
    const visibleChildren = (r.children || []).filter((child: any) =>
      sidebarMenus.isSidebarChildVisible(child, project, user),
    )
    if (visibleChildren.length === 0) continue
    const info = projectMeta[project]
    sections.push({
      key: project,
      label: t(info.labelKey),
      icon: info.icon,
      basePath: r.path as string,
      children: visibleChildren,
    })
  }
  return sections
})

const commonFilteredRoutes = computed(() =>
  [...router.options.routes].filter((r: any) => sidebarMenus.isCommonSidebarRoute(r, sidebarUser())),
)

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
  return surfaceChildren(children, 'worker').length > 0 && surfaceChildren(children, 'admin').length > 0
}

const inPageLinks = computed(() => {
  const path = route.path.replace(/\/$/, '')
  if (path.startsWith('/workschd/admin')) {
    return sidebarMenus.workschdAdminNavItems(sidebarUser()).map((item) => ({
      to: { name: item.name },
      label: t(item.labelKey),
      testId: `sidebar-workschd-admin-${item.name}`,
    }))
  }
  if (path === '/help' || path.startsWith('/help/')) {
    return sidebarMenus.HELP_SECTION_IDS.map((id) => ({
      to: `/help/${id}`,
      label: t(`help.sections.${id}.title`),
      testId: `sidebar-help-${id}`,
    }))
  }
  if (path.startsWith('/legal/')) {
    return sidebarMenus.LEGAL_DOCS.map((doc) => ({
      to: `/legal/${doc}`,
      label: t(`consulting.legal.${doc}.title`),
      testId: `sidebar-legal-${doc}`,
    }))
  }
  if (path.startsWith('/admin/rbac')) {
    return [
      { to: '/admin/rbac/roles', label: t('rbac.tabs.roles'), testId: 'sidebar-rbac-roles' },
      { to: '/admin/rbac/permissions', label: t('rbac.tabs.permissions'), testId: 'sidebar-rbac-permissions' },
      { to: '/admin/rbac/role-permissions', label: t('rbac.tabs.rolePermissions'), testId: 'sidebar-rbac-role-permissions' },
      { to: '/admin/rbac/subjects', label: t('rbac.tabs.subjects'), testId: 'sidebar-rbac-subjects' },
    ]
  }
  return []
})

const openHelp = () => {
  closeMenu()
  const href = router.resolve({ name: 'help' }).href
  window.open(href, '_blank')
}

const openFeedback = () => {
  closeMenu()
  window.open(`${import.meta.env.VITE_API_WEB}/feedback`, '_blank')
}

const logout = async () => {
  closeMenu()
  await userStore.logout()
  router.push({ name: 'login' })
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && drawerRight.value) closeMenu()
}

watch(() => route.fullPath, () => {
  if (drawerRight.value) closeMenu()
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>
