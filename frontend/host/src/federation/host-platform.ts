import { Notify } from 'quasar'
import service from '@/api/common/axios-voyagerss'
import { i18n } from '@/locales/i18n'
import { useUserStore } from '@/stores/common/store_user'

export const auth = {
  accountId: () => useUserStore().accountId,
  accessToken: () => useUserStore().accessToken,
  refreshToken: () => useUserStore().refreshToken,
  roles: () => useUserStore().user.accountRoles?.map((role) => role.roleType) ?? [],
  isWorker: () => useUserStore().isWorker,
  isTeamLeader: () => useUserStore().isTeamLeader,
  isManager: () => useUserStore().isManager,
  isSuperAdmin: () => Boolean(useUserStore().rbacProfile?.isSuperAdmin),
  permissions: () => useUserStore().rbacProfile?.permissions ?? [],
  subscriptions: () => useUserStore().rbacProfile?.subscriptions ?? useUserStore().rbacProfile?.modules ?? [],
  rbacProfile: () => useUserStore().rbacProfile,
  user: () => useUserStore().user,
  teams: () => useUserStore().teams,
  fetchTeams: () => useUserStore().fetchTeams(),
  setTeam: (teamId: number | null) => useUserStore().setTeam(teamId),
  setAccessToken: (token: string) => useUserStore().setAccessToken(token),
  logout: () => useUserStore().logout(),
  updateUser: (partial?: Record<string, unknown>) => useUserStore().updateUser(partial as never),
}

export const api = service

export const notify = {
  success(message: string) {
    Notify.create({ type: 'positive', message })
  },
  error(message: string) {
    Notify.create({ type: 'negative', message })
  },
}

export const i18nApi = {
  t(key: string, fallback?: string) {
    const translated = String(i18n.global.t(key))
    return translated === key && fallback ? fallback : translated
  },
  locale() {
    return String(i18n.global.locale.value)
  },
}

export function navigate(to: string) {
  void import('@/router').then(({ default: router }) => router.push(to))
}
