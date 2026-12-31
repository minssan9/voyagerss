import './assets/styles/index.scss'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { createAppRouter } from './router'
import { Quasar, Notify, Dialog, Loading, Dark } from 'quasar'
import '@quasar/extras/material-icons/material-icons.css'
import 'quasar/src/css/index.sass'
import './assets/styles/auth-contrast.scss'
import { i18n, loadLanaguageAsync } from "@/locales/i18n";

// import { app as firebaseApp } from './firebase/config'  // Import Firebase

import { STORAGE_KEY_DARK } from '@/composables/useDarkMode'
import { initTextSize } from '@/composables/useTextSize'
const savedDark = localStorage.getItem(STORAGE_KEY_DARK);
// Resolve initial dark mode: saved pref > system preference
const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
const initialDark = savedDark !== null ? savedDark === 'true' : prefersDark;
initTextSize()

import { useAppConfigStore } from '@/stores/common/store_app_config'
import { registerSW } from 'virtual:pwa-register'
import { setActivePinia } from 'pinia'
import { bootDevSession } from '@/boot/dev-auto-login'

declare global {
  interface Window {
    Kakao: any;
  }
}

// 새 버전 서비스워커가 활성화되면 페이지를 새로고침해 옛 번들이 남지 않게 한다 (registerType: autoUpdate)
registerSW({ immediate: true })

async function bootstrap() {
  const app = createApp(App)
  const pinia = createPinia()

  app.use(i18n)
  app.use(pinia)
  setActivePinia(pinia)

  app.use(Quasar, {
    plugins: { Notify, Dialog, Loading, Dark },
    config: {
      dark: initialDark,
      notify: {
        position: 'top-right',
        timeout: 2500,
        textColor: 'white'
      }
    }
  })

  loadLanaguageAsync(i18n.global.locale.value)

  await useAppConfigStore().load()
  await bootDevSession()

  // Router install starts the first navigation immediately. Login must finish first,
  // or protected pages redirect to /401 before the dev session token exists.
  const router = await createAppRouter()
  app.use(router)

  // window.Kakao.init(useAppConfigStore().get('VITE_KAKAO_CLIENT_ID'))

  app.mount('#app')
}

bootstrap()


