<template>
  <div class="column items-center justify-center q-pa-md auth-page">
    <div class="auth-container card">
      <header class="auth-head">
        <router-link to="/" class="auth-brand">VoyagerSS<span class="auth-brand__dot">.</span>AI</router-link>
        <h1 class="auth-title">{{ t('login.title') }}</h1>
        <p class="auth-subtitle">{{ t('login.subtitle') }}</p>
      </header>

      <div class="column q-gutter-y-sm">
        <q-btn
          class="social-login-btn social-login-btn--kakao"
          unelevated
          no-caps
          type="button"
          @click="startSocialLogin('kakao')"
        >
          <img src="/brand/kakao.svg" width="20" height="20" alt="" />
          <span class="q-ml-sm">{{ t('oauth.kakao') }}</span>
        </q-btn>
        <q-btn
          class="social-login-btn social-login-btn--google"
          unelevated
          no-caps
          type="button"
          @click="startSocialLogin('google')"
        >
          <img src="/brand/google.svg" width="20" height="20" alt="" />
          <span class="q-ml-sm">{{ t('oauth.google') }}</span>
        </q-btn>
      </div>

      <div class="auth-divider" role="separator"><span>{{ t('oauth.or') }}</span></div>

      <div class="email-login-form">
        <q-form @submit="handleLogin" class="column q-gutter-y-md">
          <q-input
            v-model="form.email"
            :label="t('login.email.label')"
            type="email"
            outlined
            class="auth-input"
            :rules="[
              val => !!val || t('login.validation.required'),
              val => isValidEmail(val) || t('login.validation.email')
            ]"
          >
            <template v-slot:prepend><q-icon name="email" /></template>
          </q-input>

          <q-input
            v-model="form.password"
            :label="t('login.password.label')"
            :type="showPassword ? 'text' : 'password'"
            outlined
            class="auth-input"
            :rules="[val => !!val || t('login.validation.required')]"
          >
            <template v-slot:prepend><q-icon name="lock" /></template>
            <template v-slot:append>
              <q-btn
                flat
                dense
                round
                type="button"
                :icon="showPassword ? 'visibility_off' : 'visibility'"
                :aria-label="showPassword ? t('passwordVisibility.hide') : t('passwordVisibility.show')"
                @click="showPassword = !showPassword"
              />
            </template>
          </q-input>

          <div class="row items-center justify-between no-wrap q-mt-md">
            <q-checkbox v-model="rememberMe" dense :label="t('login.form.rememberMe')" />
            <q-btn flat dense no-caps class="auth-link" :label="t('login.form.forgotPassword')" />
          </div>

          <q-btn
            type="submit"
            unelevated
            no-caps
            :label="t('login.button.submit')"
            class="auth-submit full-width q-mt-lg"
            :loading="loading"
          />

          <p class="auth-switch">
            {{ t('login.signup.prompt') }}
            <router-link to="/signup" class="auth-link">{{ t('login.signup.link') }}</router-link>
          </p>
        </q-form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useRoute, useRouter } from 'vue-router'
import service from '@/api/common/axios-voyagerss.js'
import { removeAllCookies } from '@/utils/cookieUtils'
import { useUserStore } from '@/stores/common/store_user'
import { rememberPostLoginRedirect, safeRedirect, takePostLoginRedirect } from '@/utils/post-login-redirect'
import Cookies from 'js-cookie'

const { t } = useI18n()
const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const apiBase = import.meta.env.VITE_API_BASE_URL || '/api'

const form = ref({ email: '', password: '' })
const showPassword = ref(false)
const rememberMe = ref(false)
const loading = ref(false)

function startSocialLogin(provider: 'google' | 'kakao') {
  removeAllCookies()
  window.location.href = `${apiBase}/identity/auth/${provider}`
}

function isValidEmail(email: string) {
  return /^(?=[a-zA-Z0-9@._%+-]{6,254}$)[a-zA-Z0-9._%+-]{1,64}@(?:[a-zA-Z0-9-]{1,63}\.){1,8}[a-zA-Z]{2,63}$/.test(email)
}

async function handleLogin() {
  loading.value = true
  try {
    const response = await service.post<{ accessToken: string; refreshToken: string }>(
      '/identity/auth/login',
      { email: form.value.email, password: form.value.password },
    )
    const { accessToken, refreshToken } = response.data
    userStore.setAccessToken(accessToken)
    if (refreshToken) userStore.setRefreshToken(refreshToken)
    await userStore.login(accessToken)
    await userStore.fetchUser()
    $q.notify({ type: 'positive', message: t('login.success') })
    takePostLoginRedirect()
    router.replace(safeRedirect(route.query.redirect) || '/workschd')
  } catch (error: any) {
    let msg = t('login.error.default')
    if (error.response?.status === 401) {
      msg = t('login.error.invalid')
    }
    $q.notify({ type: 'negative', message: msg })
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  rememberPostLoginRedirect(route.query.redirect)
  if (userStore.accessToken || Cookies.get('accessToken')) {
    router.replace(safeRedirect(route.query.redirect) || '/workschd')
    return
  }
  if (route.query.registered === '1') {
    $q.notify({ type: 'positive', message: t('signup.success'), position: 'top' })
  }
})
</script>
