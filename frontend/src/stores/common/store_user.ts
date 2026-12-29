import apiAccount from '@/api/account/api-account'
import apiTeam from '@/modules/workschd/api/api-team'
import apiRbac, { type RbacProfile } from '@/modules/workschd/api/api-rbac'
import Cookies from 'js-cookie'
import { defineStore } from 'pinia'

interface Team {
  id: number
  name: string
  region?: string
}

interface AccountRole {
  roleType: string
}

interface User {
  accountId: string | null
  identityUserId?: string | null
  accountRoles: AccountRole[] | null
  accountSnsId: string | null
  accountSnsList: any[]
  createdAt: string | null
  email: string | null
  englishName: string | null
  expired: string | null
  koreanName: string | null
  password: string | null
  phone: string
  providerType: string | null
  accessToken: string | null
  refreshToken: string | null
  role: string | null
  snsAccount: string | null
  status: string | null
  username: string | null
  profileImageUrl: string
  profileVideoUrl: string
  accountInfo?: any // Type this based on your accountInfo structure

  teamId: number | null
}

interface UserState {
  diagnostics: Record<string, any>
  monitor: Record<string, any>
  system: Record<string, any>
  filteredAlarmLevel: Array<{ text: string; value: string }>
  user: User
  accountInfo: any[] // Type this based on your accountInfo structure
  isAuthPhone: boolean
  teams: Team[]
  /** RBAC page permission codes granted to the current user */
  rbacPagePermissions: string[]
  /** Profile from GET /api/rbac/me */
  rbacProfile: RbacProfile | null
}

export const useUserStore = defineStore('user', {
  state: (): UserState => ({
    diagnostics: {},
    monitor: {},
    system: {},
    filteredAlarmLevel: [
      { text: "alert", value: "alert" },
      { text: "warning", value: "warning" },
      { text: "normal", value: "normal" },
      { text: "offline", value: "offline" },
    ],
    user: {
      accountId: null,
      accountRoles: null,
      accountSnsId: null,
      accountSnsList: [],
      createdAt: null,
      email: null,
      englishName: null,
      expired: null,
      koreanName: null,
      password: null,
      phone: '',
      providerType: null,
      accessToken: null,
      refreshToken: null,
      role: null,
      snsAccount: null,
      status: null,
      username: null,
      profileImageUrl: '',
      profileVideoUrl: '',

      teamId: null
    },
    accountInfo: [],
    isAuthPhone: false,
    teams: [],
    rbacPagePermissions: [],
    rbacProfile: null
  }),

  getters: {
    accountId: (state): string | null => state.user.accountId,
    accessToken: (state): string | null => state.user.accessToken,
    refreshToken: (state): string | null => state.user.refreshToken,
    isWorker: (state): boolean => {
      if (state.rbacProfile?.isSuperAdmin) return false
      const subscribed = state.rbacProfile?.subscriptions?.includes('workschd')
        || state.rbacProfile?.modules?.includes('workschd')
      if (!subscribed) return false
      const roles = state.user.accountRoles?.map(ar => ar.roleType) ?? []
      if (!roles.length) return false
      const leader = ['TEAM_LEADER', 'ADMIN', 'MANAGER', 'OWNER']
      if (roles.some(role => leader.includes(role))) return false
      const worker = ['MEMBER', 'WORKER', 'HELPER', 'USER', 'ROLE_USER']
      return roles.some(role => worker.includes(role))
    },
    isOwner: (state): boolean =>
      state.user.accountRoles?.map(ar => ar.roleType).includes('OWNER') ?? false,
    isManager: (state): boolean =>
      state.user.accountRoles?.map(ar => ar.roleType).includes('MANAGER') ?? false,
    isTeamLeader: (state): boolean => {
      if (state.rbacProfile?.isSuperAdmin) return true
      if (state.rbacProfile?.permissions?.includes('workschd_tasks_admin')) return true
      const roles = state.user.accountRoles?.map(ar => ar.roleType) ?? [];
      return roles.includes('TEAM_LEADER') || roles.includes('ADMIN')
        || roles.includes('MANAGER') || roles.includes('OWNER') || roles.includes('SUPER_ADMIN');
    },
    teamOptions: (state) => state.teams.map(team => ({
      label: team.name,
      value: team.id
    }))
  },

  actions: {
    async fetchUser(): Promise<User> {
      if (!this.user.accountId && !this.user.identityUserId) {
        try {
          const res = await apiAccount.getUser()
          if (res.data.accountId) Cookies.set('accountId', res.data.accountId, { expires: 7 })
          Cookies.set('username', res.data.username, { expires: 7 })
          Cookies.set('email', res.data.email, { expires: 7 })
          Cookies.set('role', res.data.accountRoles, { expires: 7 })
          this.user = { ...this.user, ...res.data }

          try {
            if (!res.data.accountId) return res.data
            const accountInfoRes = await apiAccount.getAccountInfo(res.data.accountId)
            if (accountInfoRes.data?.accountId) {
              this.user = { ...this.user, ...accountInfoRes.data }
            }
          } catch {
            // account info is optional — don't block login
          }

          try {
            if (this.user.accountId) {
              await this.fetchTeams()
              await this.fetchRbacPagePermissions()
            }
          } catch {
            // teams/RBAC load is optional — don't block login
          }

          return res.data
        } catch (error) {
          console.error('Error fetching user:', error)
          throw error
        }
      }
      return this.user
    },

    async fetchTeams(): Promise<void> {
      if (!this.user.accountId || (!this.accessToken && !Cookies.get('accessToken'))) return

      try {
        const response = await apiAccount.getTeamsByAccountId(this.user.accountId)
        this.teams = response.data.content ?? response.data
        if (!this.user.teamId && this.teams.length === 1) this.user.teamId = this.teams[0].id ?? null
      } catch (error) {
        console.error('Error fetching teams:', error)
        throw error
      }
    },

    async fetchRbacPagePermissions(): Promise<void> {
      if (!this.user.accountId) return
      try {
        const res = await apiRbac.getMe()
        this.rbacPagePermissions = res.data.data.pages.map((p) => p.code)
      } catch {
        // Non-fatal: RBAC DB might not be set up yet
        this.rbacPagePermissions = []
      }
    },

    async fetchRbacProfile(): Promise<RbacProfile | null> {
      if (!this.accessToken && !Cookies.get('accessToken')) {
        return null
      }
      try {
        const res = await apiRbac.getMe()
        if (res.data.result === 'SUCCESS' && res.data.data) {
          this.rbacProfile = res.data.data
          this.rbacPagePermissions = res.data.data.pages.map((p) => p.code)
          return this.rbacProfile
        }
      } catch {
        // Non-fatal until backend endpoint lands
      }
      this.rbacProfile = null
      this.rbacPagePermissions = []
      return null
    },

    async updateUser(partialData?: Partial<User>): Promise<User> {
      try {
        if (partialData) {
          // Update specific fields in the store
          this.user = { ...this.user, ...partialData }
        }
        const res = await apiAccount.putUser(this.user)
        this.user = res
        return res
      } catch (error) {
        console.error('Error updating user:', error)
        throw error
      }
    },

    async saveAccountInfo(accountInfo: any): Promise<User> {
      try {
        const res = await apiAccount.saveAccountInfo(accountInfo)
        this.user = { ...this.user, ...res }
        return res
      } catch (error) {
        console.error('Error saving account info:', error)
        throw error
      }
    },

    async saveAccountProfileImage({ accountId, accountProfileImage }: {
      accountId: string,
      accountProfileImage: File
    }): Promise<any> {
      try {
        const res = await apiAccount.saveProfileImg(accountId, accountProfileImage)
        return res
      } catch (error) {
        console.error('Error saving profile image:', error)
        throw error
      }
    },

    async login(token: string | null): Promise<void> {
      if (token) {
        Cookies.set('accessToken', token)
      } else {
        Cookies.remove('accessToken')
        Cookies.remove('refreshToken')
      }
    },

    async logout(): Promise<void> {
      Cookies.remove('accessToken')
      Cookies.remove('refreshToken')
      Cookies.remove('accountId')
      Cookies.remove('username')
      Cookies.remove('email')
      Cookies.remove('role')
      this.user = {
        accountId: null,
        username: null,
        email: null,
        role: null,
        accessToken: null,
        refreshToken: null,
        accountRoles: null,
        accountSnsId: null,
        accountSnsList: [],
        createdAt: null,
        englishName: null,
        expired: null,
        koreanName: null,
        password: null,
        phone: '',
        providerType: null,
        snsAccount: null,
        status: null,
        profileImageUrl: '',
        profileVideoUrl: '',
        teamId: null,
      }
      // Reset any other state properties if needed
      this.accountInfo = []
      this.rbacProfile = null
      this.rbacPagePermissions = []
    },

    setTeam(teamId: number | null): void {
      this.user.teamId = teamId
    },

    setAccessToken(accessToken: string): void {
      this.user.accessToken = accessToken
    },

    setRefreshToken(refreshToken: string): void {
      this.user.refreshToken = refreshToken
    }
  }
}) 

