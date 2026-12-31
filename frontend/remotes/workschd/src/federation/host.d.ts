declare module 'host/ui' {
  import type { DefineComponent } from 'vue'
  export const Pagination: DefineComponent
  export const ConfigFieldGrid: DefineComponent
  export const ConfigSaveActions: DefineComponent
}

declare module 'host/platform' {
  export const auth: {
    accountId(): string | null
    accessToken(): string | null
    refreshToken(): string | null
    roles(): string[]
    isWorker(): boolean
    isTeamLeader(): boolean
    isManager(): boolean
    isSuperAdmin(): boolean
    permissions(): string[]
    subscriptions(): string[]
    rbacProfile(): {
      isAdmin?: boolean
      isSuperAdmin?: boolean
      modules?: string[]
      subscriptions?: string[]
      permissions?: string[]
      roles?: Array<{ code: string }>
    } | null
    user(): {
      accountId: string | null
      accountRoles: Array<{ roleType: string }> | null
      teamId: number | null
      id?: string | null
      accessToken: string | null
      refreshToken: string | null
    }
    teams(): Array<{ id: number; name: string }>
    fetchTeams(): Promise<void>
    setTeam(teamId: number | null): void
    setAccessToken(token: string): void
    logout(): Promise<void>
    updateUser(partial?: Record<string, unknown>): Promise<unknown>
  }
  export const api: {
    get: (...args: any[]) => Promise<any>
    post: (...args: any[]) => Promise<any>
    put: (...args: any[]) => Promise<any>
    patch: (...args: any[]) => Promise<any>
    delete: (...args: any[]) => Promise<any>
  }
  export const notify: {
    success(message: string): void
    error(message: string): void
  }
  export const i18nApi: {
    t(key: string, fallback?: string): string
    locale(): string
  }
  export function navigate(to: string): void
}
