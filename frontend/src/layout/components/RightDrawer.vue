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
        <div class="col-12" v-if="userStore.user.accountId">
          <q-avatar size="22px">
            <img :src="userStore.user.profileImageUrl" />
          </q-avatar>
          <span class="q-ml-sm">{{ userStore.user.username || t('common.drawer.guest') }}</span>
        </div>
        <div class="col-12">
          <q-list>
            <q-item v-if="!userStore.user.accountId" clickable v-ripple :to="{ name: 'login' }">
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
        <!-- Account Section -->
        <div v-if="userStore.user.accountId">
          <q-item-label header>{{ t('common.drawer.account') }}</q-item-label>
          <q-item clickable v-ripple :to="{ name: 'AccountProfile' }">
            <q-item-section avatar>
              <q-icon name="person" />
            </q-item-section>
            <q-item-section>{{ t('common.drawer.profile') }}</q-item-section>
          </q-item>
          <q-item clickable v-ripple :to="{ name: 'AccountSchedule' }">
            <q-item-section avatar>
              <q-icon name="person" />
            </q-item-section>
            <q-item-section>{{ t('common.drawer.accountSchedule') }}</q-item-section>
          </q-item>
          
          <!-- Team Selector -->
          <q-item>
            <q-item-section avatar>
              <q-icon name="groups" />
            </q-item-section>
            <q-item-section>
              <q-select
                v-model="selectedTeam"
                :options="teamOptions"
                dense
                outlined
                emit-value
                map-options
                :label="t('common.drawer.selectTeam')"
                @update:model-value="handleTeamChange"
              />
            </q-item-section>
          </q-item>
        </div>
        <!-- Settings Section -->
        <q-item-label header>{{ t('common.settings') }}</q-item-label>
        
        <!-- Language Selector -->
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

        <!-- Theme Toggle -->
        <q-item clickable v-ripple @click="toggleDark">
          <q-item-section avatar>
            <q-icon :name="$q.dark.isActive ? 'light_mode' : 'dark_mode'" />
          </q-item-section>
          <q-item-section>
            {{ $q.dark.isActive ? t('common.lightMode') : t('common.darkMode') }}
          </q-item-section>
        </q-item>

        <!-- System Section -->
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
import { ref, computed, watch, onMounted } from 'vue';
import { useLayoutStore } from '@/stores/common/store_layout'
import { useUserStore } from '@/stores/common/store_user'
import { useTeamStore } from '@/modules/workschd/store/store_team'
import { storeToRefs } from 'pinia'
import { useQuasar } from 'quasar'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { loadLanaguageAsync } from '@/locales/i18n'
import { useDarkMode } from '@/composables/useDarkMode'

const router = useRouter()
const layoutStore = useLayoutStore()
const userStore = useUserStore()
const teamStore = useTeamStore()
const { drawerRight } = storeToRefs(layoutStore)
const { teamOptions } = storeToRefs(userStore)
const $q = useQuasar()
const { locale, t } = useI18n()
const { toggleDark } = useDarkMode()

const isAdmin = computed(() =>
  userStore.user.accountRoles?.map(ar => ar.roleType).includes('ADMIN') ?? false
)

// Team selection
const selectedTeam = ref(userStore.user.teamId)

const handleTeamChange = (teamId: number | null) => {
  userStore.setTeam(teamId)
  teamStore.setTeam(teamId)
}

const languageOptions = computed(() => [
  { label: t('common.language.korean'), value: 'ko' },
  { label: t('common.language.english'), value: 'en' },
  { label: t('common.language.japanese'), value: 'ja' },
])

// Load translations whenever the locale is changed via the selector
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

onMounted(() => {
  userStore.fetchTeams();
})
</script>
