<template>
  <q-drawer
    class="app-drawer app-drawer--right"
    side="right"
    v-model="drawerRight"
    :width="320"
    behavior="mobile"
    overlay
    bordered
    @update:model-value="layoutStore.setRightDrawer"
  >
    <div class="drawer-header">
      <div class="row ">
        <div class="col-12" v-if="isLoggedIn">
          <q-avatar size="22px">
            <img :src="userStore.user.profileImageUrl" />
          </q-avatar>
          <span class="q-ml-sm">{{ userStore.user.username || t('common.drawer.guest') }}</span>
        </div>
        <div class="col-12">
          <q-list>
            <q-item v-if="!isLoggedIn" clickable v-ripple :to="{ name: 'login' }">
              <q-item-section avatar>
                <q-icon name="login" />
              </q-item-section>
              <q-item-section>{{ t('common.drawer.login') }}</q-item-section>
            </q-item>
            <q-item v-else clickable v-ripple @click="logout">
              <q-item-section avatar>
                <q-icon name="logout" />
              </q-item-section>
              <q-item-section>{{ t('common.drawer.logout') }}</q-item-section>
            </q-item>
          </q-list>
        </div>
      </div>
    </div>

    <q-scroll-area class="drawer-side">
      <q-list padding >
        <div v-if="isLoggedIn">
          <q-item-label header>{{ t('common.drawer.account') }}</q-item-label>
          <q-item clickable v-ripple :to="{ name: 'AccountProfile' }">
            <q-item-section avatar>
              <q-icon name="person" />
            </q-item-section>
            <q-item-section>{{ t('common.drawer.profile') }}</q-item-section>
          </q-item>
        </div>
        <q-item-label header>{{ t('common.settings') }}</q-item-label>

        <q-item>
          <q-item-section avatar>
            <q-icon name="language" />
          </q-item-section>
          <q-item-section>
            <q-select
              v-model="locale"
              :options="languageOptions"
              dense
              outlined
              emit-value
              map-options
            />
          </q-item-section>
        </q-item>

        <q-item clickable v-ripple @click="toggleDark">
          <q-item-section avatar>
            <q-icon :name="$q.dark.isActive ? 'light_mode' : 'dark_mode'" />
          </q-item-section>
          <q-item-section>
            {{ $q.dark.isActive ? t('common.lightMode') : t('common.darkMode') }}
          </q-item-section>
        </q-item>

        <q-item-label header>{{ t('common.drawer.system') }}</q-item-label>
        <q-item clickable v-ripple @click="openHelp">
          <q-item-section avatar>
            <q-icon name="help" />
          </q-item-section>
          <q-item-section>{{ t('common.drawer.help') }}</q-item-section>
        </q-item>

        <q-item clickable v-ripple @click="openFeedback">
          <q-item-section avatar>
            <q-icon name="feedback" />
          </q-item-section>
          <q-item-section>{{ t('common.drawer.feedback') }}</q-item-section>
        </q-item>

        <q-item v-if="isSuperAdmin" clickable v-ripple :to="{ name: 'platform-subscriptions' }">
          <q-item-section avatar>
            <q-icon name="manage_accounts" />
          </q-item-section>
          <q-item-section>{{ t('routes.userPermissions') }}</q-item-section>
        </q-item>

        <q-item v-if="isAdmin" clickable v-ripple :to="{ name: 'feedback-admin' }">
          <q-item-section avatar>
            <q-icon name="rate_review" />
          </q-item-section>
          <q-item-section>{{ t('routes.feedbackAdmin') }}</q-item-section>
        </q-item>

        <q-item v-if="isAdmin" clickable v-ripple :to="{ name: 'consulting-payments-admin' }">
          <q-item-section avatar>
            <q-icon name="payments" />
          </q-item-section>
          <q-item-section>{{ t('routes.paymentsAdmin') }}</q-item-section>
        </q-item>

        <q-item v-if="isAdmin" clickable v-ripple :to="{ name: 'consulting-content-admin' }">
          <q-item-section avatar>
            <q-icon name="edit_note" />
          </q-item-section>
          <q-item-section>{{ t('routes.contentAdmin') }}</q-item-section>
        </q-item>
      </q-list>
    </q-scroll-area>

    <div class="drawer-footer">
    </div>
  </q-drawer>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useLayoutStore } from '@/stores/common/store_layout'
import { useUserStore } from '@/stores/common/store_user'
import { storeToRefs } from 'pinia'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { loadLanaguageAsync } from '@/locales/i18n'
import { useDarkMode } from '@/composables/useDarkMode'
import Cookies from 'js-cookie'

const router = useRouter()
const layoutStore = useLayoutStore()
const userStore = useUserStore()
const { drawerRight } = storeToRefs(layoutStore)
const $q = useQuasar()
const { locale, t } = useI18n()
const { toggleDark } = useDarkMode()

const isLoggedIn = computed(() =>
  Boolean(userStore.user.accountId || userStore.user.identityUserId || userStore.accessToken || Cookies.get('accessToken'))
)
const isAdmin = computed(() =>
  userStore.user.accountRoles?.map(ar => ar.roleType).includes('ADMIN') ?? false
)
const isSuperAdmin = computed(() => Boolean(userStore.rbacProfile?.isSuperAdmin))

const languageOptions = computed(() => [
  { label: t('common.language.korean'), value: 'ko' },
  { label: t('common.language.english'), value: 'en' },
  { label: t('common.language.japanese'), value: 'ja' },
])

watch(locale, (newLocale) => {
  loadLanaguageAsync(newLocale, true)
})

const openHelp = () => {
  const href = router.resolve({ name: 'help' }).href
  window.open(href, '_blank')
}

const openFeedback = () => {
  window.open(`${import.meta.env.VITE_API_WEB}/feedback`, '_blank')
}

const logout = async () => {
  await userStore.logout()
  router.push({ name: 'login' })
}
</script>
