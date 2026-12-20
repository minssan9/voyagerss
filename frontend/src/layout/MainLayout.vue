<template>
  <div>
    <div class="background-pattern"></div>
    <div>
      <ul>
        <li v-for="(notification, index) in notifications" :key="index">
          {{ notification }}
        </li>
      </ul>
    </div>
    <q-layout
      view="hHh LpR fFf"
      container
      style="height: 100vh"
      :class="layoutClasses"
    >
      <MainHeader />
      <LeftDrawer v-if="showAppChrome" />
      <RightDrawer />
      <q-page-container style="padding-bottom: 10px;">
        <q-page>
          <slot></slot>
        </q-page>
      </q-page-container>
      <WorkerBottomNav v-if="userStore.isWorker && !isTestAccount" />
      <FeedbackFloatingButton v-if="userStore.user.accountId && showAppChrome" />
      <Footer v-if="showAppChrome" />
    </q-layout>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import MainHeader from './components/MainHeader.vue'
import LeftDrawer from './components/LeftDrawer.vue'
import RightDrawer from './components/RightDrawer.vue'
import Footer from './components/Footer.vue'
import WorkerBottomNav from './components/WorkerBottomNav.vue'
import FeedbackFloatingButton from '@/components/feedback/FeedbackFloatingButton.vue'
import { useLayoutStore } from '@/stores/common/store_layout'
import { useUserStore } from '@/stores/common/store_user'
import { useTeamStore } from '@/modules/workschd/store/store_team'
import { isLocalTestAccount } from '@/utils/module-access'
import Cookies from 'js-cookie'

const layoutStore = useLayoutStore()
const userStore = useUserStore()
const teamStore = useTeamStore()
const route = useRoute()
const notifications = ref([])
const viewportMobile = ref(typeof window !== 'undefined' && window.innerWidth < 1024)

const isTestAccount = computed(() => isLocalTestAccount(userStore.user?.email))
const platformSurface = computed(() => {
  const path = route.path.replace(/\/$/, '') || '/'
  return path === '/' || path === '/workschd' || path === '/dashboard' || path.startsWith('/platform/') || path.startsWith('/workschd')
})
const showAppChrome = computed(() => !userStore.isWorker || isTestAccount.value || platformSurface.value)

const isMobileLayout = computed(() => {
  for (let i = route.matched.length - 1; i >= 0; i--) {
    if (route.matched[i].meta?.mobile) return true
  }
  const path = route.path.replace(/\/$/, '')
  if (path.startsWith('/workschd/m/') || path === '/workschd/admin/tasks/mobile') return true
  return viewportMobile.value && (path === '/workschd' || path === '/dashboard' || path.startsWith('/workschd/') || path.startsWith('/platform'))
})

const layoutClasses = computed(() => [
  'shadow-2 rounded-borders',
  {
    'with-sidebar': layoutStore.drawerLeft && showAppChrome.value,
    'layout-worker': userStore.isWorker && !isTestAccount.value,
    'layout-mobile': isMobileLayout.value,
  },
])

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (target.isContentEditable) return true
  return false
}

function onKeydown(event: KeyboardEvent) {
  if (userStore.isWorker) return
  if (event.key !== 'F4') return
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  if (isEditableTarget(event.target)) return
  event.preventDefault()
  layoutStore.toggleLeftDrawer()
}

function onResize() {
  viewportMobile.value = window.innerWidth < 1024
}

onMounted(() => {
  layoutStore.resetDrawers()
  if (Cookies.get('accessToken')) {
    userStore.fetchUser()
  }
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', onResize)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', onResize)
})
</script>
