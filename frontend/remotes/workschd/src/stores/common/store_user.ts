import { defineStore } from 'pinia'
import { auth } from 'host/platform'

function hostAuth() {
  if (import.meta.env.VITEST) return null
  try {
    return auth
  } catch {
    return null
  }
}

const useLocalUserStore = defineStore('workschd-user', {
  state: () => ({
    user: {
      accountId: null as string | null,
      accountRoles: null as Array<{ roleType: string }> | null,
      teamId: null as number | null,
      id: null as string | null,
      accessToken: null as string | null,
      refreshToken: null as string | null,
    },
    rbacProfile: null as Record<string, any> | null,
    teams: [] as Array<{ id: number; name: string }>,
  }),
  getters: {
    accountId: (state) => hostAuth()?.accountId() ?? state.user.accountId,
    accessToken: (state) => hostAuth()?.accessToken() ?? state.user.accessToken,
    refreshToken: (state) => hostAuth()?.refreshToken() ?? state.user.refreshToken,
    isWorker: () => hostAuth()?.isWorker() ?? false,
    isTeamLeader: () => hostAuth()?.isTeamLeader() ?? false,
    isManager: () => hostAuth()?.isManager() ?? false,
  },
  actions: {
    async fetchTeams() {
      const host = hostAuth()
      if (!host) return
      await host.fetchTeams()
      this.teams = host.teams()
    },
    setTeam(teamId: number | null) {
      hostAuth()?.setTeam(teamId)
      this.user.teamId = teamId
    },
    setAccessToken(accessToken: string) {
      hostAuth()?.setAccessToken(accessToken)
      this.user.accessToken = accessToken
    },
    async logout() {
      await hostAuth()?.logout()
    },
    async updateUser(partial?: Record<string, unknown>) {
      const host = hostAuth()
      if (host) return host.updateUser(partial)
      this.user = { ...this.user, ...(partial ?? {}) }
      return this.user
    },
  },
})

export function useUserStore() {
  const store = useLocalUserStore()
  const host = hostAuth()
  if (!host) return store
  return new Proxy(store, {
    get(target, prop, receiver) {
      if (prop === 'user') return host.user()
      if (prop === 'rbacProfile') return host.rbacProfile()
      if (prop === 'teams') return host.teams()
      return Reflect.get(target, prop, receiver)
    },
  })
}
