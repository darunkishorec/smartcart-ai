import type { AdminRole } from '@smartcart/types';

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  store_manager: 'Store Manager',
  staff: 'Staff',
  viewer: 'Viewer',
};

export const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  super_admin: 'Full access — settings, roles, all modules',
  store_manager: 'Catalog, inventory, orders, layouts, verification',
  staff: 'Orders, customers, trolleys, verification',
  viewer: 'Read-only analytics and reports',
};
