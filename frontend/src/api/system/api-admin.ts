import service from '@/api/common/axios-voyagerss'

export interface AdminField {
  name: string
  label?: string
  type?: 'string' | 'text' | 'int' | 'float' | 'bool' | 'date' | 'password'
  required?: boolean
  options?: string[]
  createOnly?: boolean
  updateOnly?: boolean
  hint?: string
}

export interface AdminResource {
  key: string
  module: string
  fields: AdminField[]
  readOnly?: boolean
  note?: string
}

export interface AdminUser {
  id: string
  email: string | null
  displayName: string | null
  status: string
  modules: string[]
  roles: string[]
  createdAt: string
}

export interface AdminConfigEntry {
  key: string
  category: string
  description: string | null
  isSecret: boolean
  value: string
  updatedBy: string | null
  updatedAt: string
}

export interface AdminCrudApi<T = Record<string, any>> {
  list(): Promise<T[]>
  create(body: Record<string, unknown>): Promise<unknown>
  update(id: string | number, body: Record<string, unknown>): Promise<unknown>
  remove(id: string | number): Promise<unknown>
}

async function get<T>(url: string): Promise<T> {
  const res = await service.get<{ data: T }>(url)
  return res.data.data
}

export function adminCrud<T = Record<string, any>>(path: string): AdminCrudApi<T> {
  const item = (id: string | number) => `${path}/${encodeURIComponent(id)}`
  return {
    list: () => get<T[]>(path),
    create: (body) => service.post(path, body),
    update: (id, body) => service.put(item(id), body),
    remove: (id) => service.delete(item(id)),
  }
}

export const adminUsers = adminCrud<AdminUser>('/admin/users')
export const adminConfig = adminCrud<AdminConfigEntry>('/admin/config')
export const fetchAdminResources = () => get<AdminResource[]>('/admin/records')
