import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MANAGER_PERMISSIONS,
  hasPermission,
  isInternalStaff,
  isOwner,
  isPresenter,
  isStaffUser,
} from '../permissions';
import type { UserProfile } from '../../types/database';

const baseProfile: UserProfile = {
  id: 'u1',
  full_name: 'Test User',
  email: 'test@moinevents.com',
  phone: null,
  role: 'manager',
  is_active: true,
  theme_preference: 'light',
  permissions: { ...DEFAULT_MANAGER_PERMISSIONS },
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('RBAC permissions', () => {
  it('grants all permissions to active owner', () => {
    const owner: UserProfile = { ...baseProfile, role: 'owner' };
    expect(isOwner(owner)).toBe(true);
    expect(isInternalStaff(owner)).toBe(true);
    expect(isPresenter(owner)).toBe(false);
    expect(hasPermission(owner, 'can_approve_vadakam')).toBe(true);
    expect(hasPermission(owner, 'can_delete_financial_records')).toBe(true);
    expect(hasPermission(owner, 'can_export_backups')).toBe(true);
  });

  it('denies all permissions when user is inactive', () => {
    const inactiveOwner: UserProfile = { ...baseProfile, role: 'owner', is_active: false };
    expect(isOwner(inactiveOwner)).toBe(false);
    expect(hasPermission(inactiveOwner, 'can_create_bookings')).toBe(false);
  });

  it('enforces explicit manager permissions for sensitive actions', () => {
    expect(hasPermission(baseProfile, 'can_create_bookings')).toBe(true);
    expect(hasPermission(baseProfile, 'can_approve_vadakam')).toBe(false);
    expect(hasPermission(baseProfile, 'can_override_staff_conflicts')).toBe(false);
    expect(hasPermission(baseProfile, 'can_view_financials')).toBe(false);

    const elevated: UserProfile = {
      ...baseProfile,
      permissions: { ...DEFAULT_MANAGER_PERMISSIONS, can_approve_vadakam: true },
    };
    expect(hasPermission(elevated, 'can_approve_vadakam')).toBe(true);
  });

  it('isolates presenter role from internal operational/financial permissions', () => {
    const presenter: UserProfile = {
      ...baseProfile,
      role: 'presenter',
      permissions: { ...DEFAULT_MANAGER_PERMISSIONS, can_view_financials: true },
    };
    expect(isPresenter(presenter)).toBe(true);
    expect(isInternalStaff(presenter)).toBe(false);
    expect(isOwner(presenter)).toBe(false);
    expect(hasPermission(presenter, 'can_view_financials')).toBe(false);
    expect(hasPermission(presenter, 'can_manage_staff')).toBe(false);
    expect(hasPermission(presenter, 'can_manage_inventory')).toBe(false);
  });

  it('isolates staff role to Staff Portal only', () => {
    const staff: UserProfile = {
      ...baseProfile,
      role: 'staff',
      permissions: { ...DEFAULT_MANAGER_PERMISSIONS, can_create_bookings: true },
    };
    expect(isStaffUser(staff)).toBe(true);
    expect(isInternalStaff(staff)).toBe(false);
    expect(isOwner(staff)).toBe(false);
    expect(isPresenter(staff)).toBe(false);
    expect(hasPermission(staff, 'can_create_bookings')).toBe(false);
    expect(hasPermission(staff, 'can_view_financials')).toBe(false);
  });
});
