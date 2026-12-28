import { SetMetadata } from '@nestjs/common';

export const RBAC_SUPER_ADMIN_KEY = 'rbacSuperAdmin';

/** Top-level system admin only (SUPER_ADMIN). Module ADMIN is not enough. */
export const RequireSuperAdmin = () => SetMetadata(RBAC_SUPER_ADMIN_KEY, true);
