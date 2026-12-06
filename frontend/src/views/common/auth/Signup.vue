<template>
  <div class="column items-center justify-center q-pa-md auth-page">
    <div class="auth-container card">
      <header class="auth-head">
        <router-link to="/" class="auth-brand">VoyagerSS<span class="auth-brand__dot">.</span>AI</router-link>
        <h1 class="auth-title">{{ t('signup.title') }}</h1>
      </header>
      
      <q-form @submit="handleSignup" class="column q-gutter-y-md">
        <q-input
          v-model="signupForm.email"
          :label="t('signup.email.label')"
          type="email"
          outlined
          class="auth-input"
          :rules="[
            val => !!val || t('signup.validation.required'),
            val => isValidEmail(val) || t('signup.validation.email')
          ]"
        >
          <template v-slot:prepend>
            <q-icon name="email" />
          </template>
        </q-input>

        <q-input
          v-model="signupForm.username"
          :label="t('signup.username.label')"
          outlined
          class="auth-input"
          :rules="[
            val => !!val || t('signup.validation.required'),
            val => val.length >= 2 || t('signup.validation.username.length')
          ]"
        >
          <template v-slot:prepend>
            <q-icon name="person" />
          </template>
        </q-input>

        <q-input
          v-model="signupForm.password"
          :label="t('signup.password.label')"
          type="password"
          outlined
          class="auth-input"
          :rules="[
            val => !!val || t('signup.validation.required'),
            val => val.length >= 4 || t('signup.validation.password.length')
          ]"
        >
          <template v-slot:prepend>
            <q-icon name="lock" />
          </template>
        </q-input>

        <q-input
          v-model="signupForm.confirmPassword"
          :label="t('signup.confirmPassword.label')"
          type="password"
          outlined
          class="signup-input"
          :rules="[
            val => !!val || t('signup.validation.required'),
            val => val === signupForm.password || t('signup.validation.password.match')
          ]"
        >
          <template v-slot:prepend>
            <q-icon name="lock" />
          </template>
        </q-input>

        

        <q-btn
          type="submit"
          unelevated
          no-caps
          :label="t('signup.button.submit')"
          class="auth-submit full-width q-mt-lg"
        />

        <p class="auth-switch">
          {{ t('signup.login.prompt') }}
          <router-link to="/login" class="auth-link">{{ t('signup.login.link') }}</router-link>
        </p>
      </q-form>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useQuasar } from 'quasar'
import { useRouter } from 'vue-router'
import apiAccount from "@/api/account/api-account"

const { t } = useI18n()
const $q = useQuasar()
const router = useRouter()

const signupForm = ref({
  email: '',
  username: '',
  password: '',
  confirmPassword: ''
})

function isValidEmail(email) {
  const emailPattern = /^(?=[a-zA-Z0-9@._%+-]{6,254}$)[a-zA-Z0-9._%+-]{1,64}@(?:[a-zA-Z0-9-]{1,63}\.){1,8}[a-zA-Z]{2,63}$/
  return emailPattern.test(email)
}

const handleSignup = async () => {
  try {
    const response = await apiAccount.signup({
      email: signupForm.value.email,
      username: signupForm.value.username,
      password: signupForm.value.password
    })

    if (response) {
      $q.notify({type: 'positive', message: t('signup.success') })
      router.push('/login')
    }
  } catch (error) {
    console.error('Signup error:', error)
    let errorMessage = t('signup.error.default')
    
    if (error.response?.status === 409) {
      errorMessage = t('signup.error.emailExists')
    }
    
    $q.notify({ type: 'negative', message: errorMessage })
  }
}
</script>
