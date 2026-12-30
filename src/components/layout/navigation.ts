import type { ComponentType } from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  BookOpenCheck,
  Sparkles,
  Users,
  UtensilsCrossed,
  ClipboardList,
  UserCheck,
  WalletCards,
  Wallet,
  CheckSquare,
  Handshake,
  Truck,
  Receipt,
  CreditCard,
  BarChart3,
  BellRing,
  Settings,
} from 'lucide-react';
import type { PermissionKey } from '../../types/database';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: ComponentType<{ className?: string }>;
  requiredPermission?: PermissionKey;
  ownerOnly?: boolean;
}

export interface NavGroup {
  id: string;
  label: string;
  defaultOpen?: boolean;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'workspace',
    label: 'Workspace',
    defaultOpen: true,
    items: [
      { id: 'dashboard', label: 'Dashboard', path: '/', icon: LayoutDashboard },
      { id: 'events', label: 'Events', path: '/events', icon: BookOpenCheck },
      { id: 'calendar', label: 'Calendar', path: '/calendar', icon: CalendarDays },
      { id: 'customers', label: 'Clients', path: '/customers', icon: Users },
    ],
  },
  {
    id: 'catalog',
    label: 'Catalog & Kitchen',
    defaultOpen: true,
    items: [
      { id: 'catering', label: 'Menus & Recipes', path: '/catering', icon: UtensilsCrossed },
      { id: 'builder', label: 'Stages & Catalog', path: '/builder', icon: Sparkles },
      { id: 'inventory-list', label: 'Inventory List', path: '/inventory-list', icon: ClipboardList },
    ],
  },
  {
    id: 'finance',
    label: 'Team & Finance',
    defaultOpen: true,
    items: [
      { id: 'staff', label: 'Staff & Chefs', path: '/staff', icon: UserCheck },
      { id: 'my-wallet', label: 'My Wallet & Spend', path: '/my-wallet', icon: Wallet },
      { id: 'payments', label: 'Payments', path: '/payments', icon: CreditCard },
      { id: 'salaries', label: 'Salaries & Vadakam', path: '/salaries', icon: WalletCards, ownerOnly: true },
      { id: 'expenses', label: 'Expenses', path: '/expenses', icon: Receipt, ownerOnly: true },
      { id: 'reports', label: 'Reports (P&L)', path: '/reports', icon: BarChart3, ownerOnly: true },
    ],
  },
  {
    id: 'ops',
    label: 'Operations',
    defaultOpen: true,
    items: [
      { id: 'tasks', label: 'Tasks', path: '/tasks', icon: CheckSquare },
      { id: 'partners', label: 'Partners', path: '/partners', icon: Handshake },
      { id: 'transport', label: 'Transport', path: '/transport', icon: Truck },
      { id: 'notifications', label: 'Alerts', path: '/notifications', icon: BellRing },
      { id: 'settings', label: 'Settings', path: '/settings', icon: Settings, ownerOnly: true },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
