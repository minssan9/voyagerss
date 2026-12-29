import { AxiosResponse } from 'axios';
import service from '@/api/common/axios-voyagerss';

export interface RbacRole {
  id: number;
  code: string;
  name: string;
  description?: string;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { rolePermissions: number; subjectRoles: number };
}

export interface RbacPermission {
  id: number;
  code: string;
  name: string;
  type: 'PAGE' | 'API';
  module: string;
  resource: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RbacSubjectDisplay {
  subjectId: string;
  identityUserId: string | null;
  displayName: string | null;
  email: string | null;
  label: string;
  missing: boolean;
}

export interface RbacSubjectRole {
  id: number;
  module: string;
  subjectId: string;
  roleId: number;
  role: RbacRole;
  createdAt: string;
  subjectDisplay?: RbacSubjectDisplay | null;
}

export interface AdminIdentityUserRow {
  userId: string;
  email: string | null;
  displayName: string | null;
  status: string;
  modules: string[];
}

export interface DeclaredPermission extends RbacPermission {
  inDb: boolean;
  dbId: number | null;
  defaultRoles?: string[];
}

export interface SyncResult {
  message: string;
  created: number;
  updated: number;
  rolesAssigned: number;
  total: number;
}

export interface RbacMeRole {
  code: string;
  module: string;
}

export interface RbacMePage {
  code: string;
  module: string;
  resource: string;
}

export interface RbacProfile {
  userId: string;
  roles: RbacMeRole[];
  pages: RbacMePage[];
  modules: string[];
  isAdmin: boolean;
  isSuperAdmin?: boolean;
  subscriptions?: string[];
  permissions?: string[];
}

const apiRbac = {
  getMe(): Promise<AxiosResponse<{ result: string; data: RbacProfile }>> {
    return service.get('/rbac/me');
  },

  // Roles
  listRoles(): Promise<AxiosResponse<{ data: RbacRole[] }>> {
    return service.get('/rbac/roles');
  },
  getRole(id: number): Promise<AxiosResponse<{ data: RbacRole & { rolePermissions: { permission: RbacPermission }[] } }>> {
    return service.get(`/rbac/roles/${id}`);
  },
  createRole(data: { code: string; name: string; description?: string }): Promise<AxiosResponse<{ data: RbacRole }>> {
    return service.post('/rbac/roles', data);
  },
  updateRole(id: number, data: { name?: string; description?: string }): Promise<AxiosResponse<{ data: RbacRole }>> {
    return service.put(`/rbac/roles/${id}`, data);
  },
  deleteRole(id: number): Promise<AxiosResponse<void>> {
    return service.delete(`/rbac/roles/${id}`);
  },

  // Permissions
  listPermissions(params?: { module?: string; type?: string }): Promise<AxiosResponse<{ data: RbacPermission[] }>> {
    return service.get('/rbac/permissions', { params });
  },
  createPermission(data: {
    code: string; name: string; type: 'PAGE' | 'API';
    module: string; resource: string; description?: string;
  }): Promise<AxiosResponse<{ data: RbacPermission }>> {
    return service.post('/rbac/permissions', data);
  },
  updatePermission(id: number, data: Partial<RbacPermission>): Promise<AxiosResponse<{ data: RbacPermission }>> {
    return service.put(`/rbac/permissions/${id}`, data);
  },
  deletePermission(id: number): Promise<AxiosResponse<void>> {
    return service.delete(`/rbac/permissions/${id}`);
  },

  // Role-Permission assignments
  getRolePermissions(roleId: number): Promise<AxiosResponse<{ data: { permission: RbacPermission }[] }>> {
    return service.get(`/rbac/roles/${roleId}/permissions`);
  },
  setRolePermissions(roleId: number, permissionIds: number[]): Promise<AxiosResponse<{ message: string }>> {
    return service.put(`/rbac/roles/${roleId}/permissions`, { permissionIds });
  },

  // Subject-Role assignments
  listSubjectRoles(params?: { module?: string; subjectId?: string; search?: string }): Promise<AxiosResponse<{ data: RbacSubjectRole[] }>> {
    return service.get('/rbac/subjects', { params });
  },
  listAdminUsers(q?: string): Promise<AxiosResponse<{ result: string; data: AdminIdentityUserRow[] }>> {
    return service.get('/rbac/user-permissions/users', { params: q ? { q } : undefined });
  },
  getSubjectRoles(module: string, subjectId: string): Promise<AxiosResponse<{ data: RbacSubjectRole[] }>> {
    return service.get(`/rbac/subjects/${module}/${subjectId}/roles`);
  },
  setSubjectRoles(module: string, subjectId: string, roleIds: number[]): Promise<AxiosResponse<{ message: string }>> {
    return service.put(`/rbac/subjects/${module}/${subjectId}/roles`, { roleIds });
  },
  getSubjectPermissions(module: string, subjectId: string): Promise<AxiosResponse<{ data: RbacPermission[] }>> {
    return service.get(`/rbac/subjects/${module}/${subjectId}/permissions`);
  },

  // Sync — code-declared permissions
  getDeclaredPermissions(): Promise<AxiosResponse<{ data: DeclaredPermission[] }>> {
    return service.get('/rbac/permissions/declared');
  },
  syncPermissions(): Promise<AxiosResponse<SyncResult>> {
    return service.post('/rbac/sync');
  },
};

export default apiRbac;
