import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { getSupabaseClient } from '../../lib/supabase';
import { fetchAllProfiles } from '../../services/api';
import { creditDueStaffSalaries } from '../../services/staffService';
import { ALL_NAV_ITEMS, NAV_GROUPS } from './navigation';
import { Button } from '../ui/Button';
import { QuickBookingModal } from '../../features/events/QuickBookingModal';

export function AppLayout({ children }: { children: ReactNode }) {
  const { profile, settings, signOut, hasPermission, isOwner } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const autoSyncedRef = useRef(false);

  const { data: profilesForBadge = [] } = useQuery({
    queryKey: ['profiles'],
    queryFn: fetchAllProfiles,
    enabled: isOwner,
    refetchInterval: 30000,
  });
  const pendingAccessCount = isOwner
    ? profilesForBadge.filter((u) => !u.is_active).length
    : 0;

  // Automatically end past confirmed events & credit allocated staff balances once per session
  useEffect(() => {
    if (!profile || autoSyncedRef.current) return;
    autoSyncedRef.current = true;
    creditDueStaffSalaries()
      .then((credited) => {
        if (credited > 0) {
          void queryClient.invalidateQueries({ queryKey: ['events'] });
          void queryClient.invalidateQueries({ queryKey: ['salary_ledger'] });
          void queryClient.invalidateQueries({ queryKey: ['staff_allocations'] });
        }
      })
      .catch(() => {
        // Silent background sync
      });
  }, [profile, queryClient]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('moin-events-sidebar-collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    main: true,
    more: false,
  });
  const [quickBookingOpen, setQuickBookingOpen] = useState(false);

  const toggleCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('moin-events-sidebar-collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleThemeToggle = async () => {
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    if (profile) {
      try {
        const sb = getSupabaseClient();
        await sb.from('profiles').update({ theme_preference: nextTheme }).eq('id', profile.id);
      } catch {
        // Local theme already updated
      }
    }
  };

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const currentNav =
    ALL_NAV_ITEMS.find((item) =>
      item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
    ) ?? ALL_NAV_ITEMS[0];

  const brandName = settings?.business_name || 'MOIN EVENTS';

  const renderNavLinks = (isMobile = false) => (
    <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => {
          if (item.ownerOnly && !isOwner) return false;
          if (item.requiredPermission && !hasPermission(item.requiredPermission)) return false;
          return true;
        });

        if (visibleItems.length === 0) return null;
        const groupOpen = openGroups[group.id] ?? true;

        return (
          <div key={group.id} className="space-y-1">
            {(!sidebarCollapsed || isMobile) && (
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
              >
                <span>{group.label}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${groupOpen ? '' : '-rotate-90'}`}
                />
              </button>
            )}
            {(groupOpen || (sidebarCollapsed && !isMobile)) && (
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={() => isMobile && setMobileMenuOpen(false)}
                      title={sidebarCollapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-medium transition-all ${
                          isActive
                            ? 'bg-gradient-to-r from-amber-700 to-rose-900 text-white shadow-sm dark:from-amber-600 dark:to-rose-800'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                        } ${sidebarCollapsed && !isMobile ? 'justify-center px-2' : ''}`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {(!sidebarCollapsed || isMobile) && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-68'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-600 via-amber-700 to-rose-900 text-sm font-extrabold text-white shadow-sm">
              ME
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate font-editorial text-base font-bold tracking-tight text-[var(--text-primary)]">
                  {brandName}
                </p>
                <p className="truncate text-[10px] uppercase tracking-widest text-amber-700 dark:text-amber-400">
                  Event Atelier
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={toggleCollapse}
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderNavLinks(false)}

        <div className="border-t border-[var(--border-subtle)] p-3">
          {!sidebarCollapsed ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-subtle)] p-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                  {profile?.full_name}
                </p>
                <p className="truncate text-[11px] uppercase tracking-wide text-amber-700 dark:text-amber-400 font-medium">
                  {profile?.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                title="Sign out"
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-surface)] hover:text-rose-600 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signOut()}
              title="Sign out"
              className="flex w-full justify-center rounded-lg p-2 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-rose-600 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-950/65"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[var(--bg-surface)] shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-600 via-amber-700 to-rose-900 text-sm font-extrabold text-white">
                  ME
                </div>
                <span className="font-editorial text-base font-bold">{brandName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[var(--text-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(true)}
            <div className="border-t border-[var(--border-subtle)] p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold">{profile?.full_name}</p>
                <p className="text-[11px] uppercase text-amber-700 dark:text-amber-400">
                  {profile?.role}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                Sign Out
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-editorial text-xl font-bold text-[var(--text-primary)]">
              {currentNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {hasPermission('can_create_bookings') && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setQuickBookingOpen(true)}
              >
                <span className="hidden sm:inline">Book Event</span>
                <span className="sm:hidden">Book</span>
              </Button>
            )}
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative rounded-xl border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              title={
                pendingAccessCount > 0
                  ? `${pendingAccessCount} pending access request(s)`
                  : 'Celebration Alerts'
              }
            >
              <Bell className="h-4 w-4" />
              {pendingAccessCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-xs">
                  {pendingAccessCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleThemeToggle()}
              className="rounded-xl border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      <QuickBookingModal open={quickBookingOpen} onClose={() => setQuickBookingOpen(false)} />
    </div>
  );
}
