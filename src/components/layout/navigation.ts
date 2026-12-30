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
    id: 'main',
    label: 'Event Studio',
    defaultOpen: true,
    items: [
      { id: 'dashboard', label: 'Home', path: '/', icon: LayoutDashboard },
      { id: 'events', label: 'Events', path: '/events', icon: BookOpenCheck },
      { id: 'calendar', label: 'Calendar', path: '/calendar', icon: CalendarDays },
      { id: 'catering', label: 'Menus & Recipes', path: '/catering', icon: UtensilsCrossed },
      { id: 'builder', label: 'Stages & Catalog', path: '/builder', icon: Sparkles },
      { id: 'inventory-list', label: 'Inventory List', path: '/inventory-list', icon: ClipboardList },
      { id: 'my-wallet', label: 'My Wallet & Spend', path: '/my-wallet', icon: Wallet },
      { id: 'customers', label: 'Clients', path: '/customers', icon: Users },
    ],
  },
  {
    id: 'more',
    label: 'More Operations',
    defaultOpen: false,
    items: [
      { id: 'staff', label: 'Staff & Chefs', path: '/staff', icon: UserCheck },
      { id: 'salaries', label: 'Salaries & Vadakam', path: '/salaries', icon: WalletCards, ownerOnly: true },
      { id: 'tasks', label: 'Tasks', path: '/tasks', icon: CheckSquare },
      { id: 'partners', label: 'Partners', path: '/partners', icon: Handshake },
      { id: 'transport', label: 'Transport', path: '/transport', icon: Truck },
      { id: 'expenses', label: 'Expenses', path: '/expenses', icon: Receipt, ownerOnly: true },
      { id: 'payments', label: 'Payments', path: '/payments', icon: CreditCard },
      {
        id: 'reports',
        label: 'Reports (P&L)',
        path: '/reports',
        icon: BarChart3,
        ownerOnly: true,
      },
      { id: 'notifications', label: 'Alerts', path: '/notifications', icon: BellRing },
      { id: 'settings', label: 'Settings', path: '/settings', icon: Settings, ownerOnly: true },
    ],
  },
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
