import type { ManagerPermissions, PermissionKey, UserProfile } from '../types/database';

export const DEFAULT_MANAGER_PERMISSIONS: ManagerPermissions = {
  can_create_bookings: true,
  can_edit_bookings: true,
  can_delete_bookings: false,
  can_view_financials: false,
  can_record_payments: true,
  can_delete_financial_records: false,
  can_manage_inventory: true,
  can_adjust_stock: false,
  can_manage_staff: true,
  can_override_staff_conflicts: false,
  can_approve_vadakam: false,
  can_manage_salary_rules: false,
  can_manage_catalog: true,
  can_manage_vendors: true,
  can_export_backups: false,
};

export const PERMISSION_DEFINITIONS: ReadonlyArray<{
  key: PermissionKey;
  label: string;
  description: string;
  sensitive?: boolean;
}> = [
  {
    key: 'can_create_bookings',
    label: 'Create Bookings',
    description: 'Create new quick bookings, full events, and duplicate drafts.',
  },
  {
    key: 'can_edit_bookings',
    label: 'Edit Bookings & Event Plans',
    description: 'Modify event details, menus, services, schedules, and tasks.',
  },
  {
    key: 'can_delete_bookings',
    label: 'Delete Bookings',
    description: 'Permanently delete draft or cancelled booking records.',
    sensitive: true,
  },
  {
    key: 'can_view_financials',
    label: 'View Internal Costs & Profit',
    description: 'View internal service costs, catering costs, and profit margins.',
    sensitive: true,
  },
  {
    key: 'can_record_payments',
    label: 'Record Payments & Expenses',
    description: 'Log customer payment receipts and operational event expenses.',
  },
  {
    key: 'can_delete_financial_records',
    label: 'Delete Financial Records',
    description: 'Delete recorded payments, expenses, or salary ledger entries.',
    sensitive: true,
  },
  {
    key: 'can_manage_inventory',
    label: 'Manage Inventory & Issue Stock',
    description: 'Add stock purchases, reserve ingredients, and issue items to events.',
  },
  {
    key: 'can_adjust_stock',
    label: 'Authorize Stock Adjustments',
    description: 'Record manual stock corrections, wastage overrides, or negative stock adjustments.',
    sensitive: true,
  },
  {
    key: 'can_manage_staff',
    label: 'Manage Staff & Allocations',
    description: 'Create/edit staff profiles and assign staff to events.',
  },
  {
    key: 'can_override_staff_conflicts',
    label: 'Override Staff Conflicts',
    description: 'Assign a staff member to an overlapping event date with an audit reason.',
    sensitive: true,
  },
  {
    key: 'can_approve_vadakam',
    label: 'Approve Vadakam Advances',
    description: 'Approve or reject staff Vadakam advance requests.',
    sensitive: true,
  },
  {
    key: 'can_manage_salary_rules',
    label: 'Modify Salary & Deksha Rules',
    description: 'Edit daily rates, Deksha multipliers, and salary calculation rules.',
    sensitive: true,
  },
  {
    key: 'can_manage_catalog',
    label: 'Manage Catalog & Menus',
    description: 'Edit MOIN EVENTS catalog items, categories, recipes, and menus.',
  },
  {
    key: 'can_manage_vendors',
    label: 'Coordinate Partner Vendors',
    description: 'Manage partner vendor contacts and internal fulfillment statuses.',
  },
  {
    key: 'can_export_backups',
    label: 'Export Business Backups',
    description: 'Download full business database backups and file manifests.',
    sensitive: true,
  },
];

export function hasPermission(
  profile: UserProfile | null | undefined,
  permission: PermissionKey
): boolean {
  if (!profile || !profile.is_active) return false;
  if (profile.role === 'presenter' || profile.role === 'staff') return false;
  if (profile.role === 'owner') return true;
  return Boolean(profile.permissions?.[permission]);
}

export function isOwner(profile: UserProfile | null | undefined): boolean {
  return Boolean(profile && profile.is_active && profile.role === 'owner');
}

export function isPresenter(profile: UserProfile | null | undefined): boolean {
  return Boolean(profile && profile.is_active && profile.role === 'presenter');
}

export function isStaffUser(profile: UserProfile | null | undefined): boolean {
  return Boolean(profile && profile.is_active && profile.role === 'staff');
}

export function isInternalStaff(profile: UserProfile | null | undefined): boolean {
  return Boolean(
    profile && profile.is_active && (profile.role === 'owner' || profile.role === 'manager')
  );
}
