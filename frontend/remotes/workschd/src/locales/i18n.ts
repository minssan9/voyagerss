import { i18nApi } from 'host/platform'

export const i18n = {
  global: {
    t: (key: string, fallback?: string) => i18nApi.t(key, fallback),
    locale: {
      get value() {
        return i18nApi.locale()
      },
    },
  },
}
