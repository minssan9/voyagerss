import { defineStore } from 'pinia'

const useLocalUserStore = defineStore('user', {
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
})

export const auth = {
  accountId: () => useLocalUserStore().user.accountId,
  accessToken: () => useLocalUserStore().user.accessToken,
  refreshToken: () => useLocalUserStore().user.refreshToken,
  roles: () => useLocalUserStore().user.accountRoles?.map((role) => role.roleType) ?? [],
  isWorker: () => false,
  isTeamLeader: () => false,
  isManager: () => false,
  isSuperAdmin: () => Boolean(useLocalUserStore().rbacProfile?.isSuperAdmin),
  permissions: () => useLocalUserStore().rbacProfile?.permissions ?? [],
  subscriptions: () => useLocalUserStore().rbacProfile?.subscriptions ?? [],
  rbacProfile: () => useLocalUserStore().rbacProfile,
  user: () => useLocalUserStore().user,
  teams: () => useLocalUserStore().teams,
  fetchTeams: async () => undefined,
  setTeam: (teamId: number | null) => {
    useLocalUserStore().user.teamId = teamId
  },
  setAccessToken: (token: string) => {
    useLocalUserStore().user.accessToken = token
  },
  logout: async () => undefined,
  updateUser: async (partial?: Record<string, unknown>) => {
    const store = useLocalUserStore()
    store.user = { ...store.user, ...(partial ?? {}) }
    return store.user
  },
}

export const api = {
  get: async () => ({ data: {} }),
  post: async () => ({ data: {} }),
  put: async () => ({ data: {} }),
  patch: async () => ({ data: {} }),
  delete: async () => ({ data: {} }),
}

export const notify = {
  success() {},
  error() {},
}

export const i18nApi = {
  t: (key: string, fallback?: string) => fallback ?? key,
  locale: () => 'ko',
}

export function navigate() {}
