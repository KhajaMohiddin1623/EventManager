import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { getSupabaseClient } from '../../lib/supabase';
import { fetchAllProfiles } from '../../services/api';
import { creditDueStaffSalaries } from '../../services/staffService';
import { ALL_NAV_ITEMS, NAV_GROUPS } from './navigation';
import { BrandLogo } from '../shared/BrandLogo';
import { LanguageSwitcher } from '../shared/LanguageSwitcher';
import { TopFetchProgressBar } from '../ui/Loading';
import { Button } from '../ui/Button';
import { QuickBookingModal } from '../../features/events/QuickBookingModal';
import { MoinAssistantWidget } from '../shared/MoinAssistantWidget';

export function AppLayout({ children }: { children: ReactNode }) {
  const { profile, settings, signOut, hasPermission, isOwner } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useLanguage();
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

  const currentNav =
    ALL_NAV_ITEMS.find((item) =>
      item.path === '/' ? location.pathname === '/' : location.pathname.startsWith(item.path)
    ) ?? ALL_NAV_ITEMS[0];

  const brandName = settings?.business_name || 'MOIN EVENTS';
  const initials = (profile?.full_name || 'ME')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const renderNavSections = (isMobile = false) => {
    const collapsed = sidebarCollapsed && !isMobile;
    return (
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => {
            if (item.ownerOnly && !isOwner) return false;
            if (item.requiredPermission && !hasPermission(item.requiredPermission)) return false;
            return true;
          });
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.id} className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-zinc-500">
                  {t(`navGroup.${group.id}`, group.label)}
                </p>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const label =
                    isOwner && item.id === 'my-wallet'
                      ? t('nav.managerCash', 'Manager Cash')
                      : t(`nav.${item.id}`, item.label);
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      end={item.path === '/'}
                      onClick={() => isMobile && setMobileMenuOpen(false)}
                      title={collapsed ? label : undefined}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-all ${
                          isActive
                            ? 'bg-champagne-400/15 text-white'
                            : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white'
                        } ${collapsed ? 'justify-center px-2' : ''}`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-champagne-400" />
                          )}
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive
                                ? 'text-champagne-400'
                                : 'text-slate-400 group-hover:text-slate-200'
                            }`}
                          />
                          {!collapsed && (
                            <span className="flex-1 truncate">{label}</span>
                          )}
                          {!collapsed &&
                            item.id === 'notifications' &&
                            pendingAccessCount > 0 && (
                              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                                {pendingAccessCount}
                              </span>
                            )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    );
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <TopFetchProgressBar />
      {/* Desktop Executive Left Section Sidebar */}
      <aside
        className={`no-print hidden md:flex sticky top-0 h-screen shrink-0 flex-col border-r border-stone-800/80 dark:border-zinc-800 bg-[var(--bg-sidebar)] text-white transition-all duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[228px] lg:w-[244px]'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-14 items-center justify-between border-b border-white/[0.08] px-3.5">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden min-w-0">
            <BrandLogo size="sm" brandName={brandName} />
            {!sidebarCollapsed && (
              <div className="min-w-0 leading-tight">
                <p className="truncate font-editorial text-sm font-semibold tracking-wide text-white">
                  {brandName}
                </p>
                <p className="truncate text-[10px] font-medium uppercase tracking-wider text-champagne-300/90">
                  {isOwner ? t('portal.ownerStudio') : t('portal.managerPortal')}
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={toggleCollapse}
            className="rounded-md p-1 text-slate-400 hover:bg-white/[0.08] hover:text-white cursor-pointer"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {renderNavSections(false)}

        {/* User Profile Footer */}
        <div className="border-t border-white/[0.08] p-2.5">
          {!sidebarCollapsed ? (
            <div className="flex items-center gap-2.5 rounded-lg bg-white/[0.05] px-2.5 py-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-champagne-400/20 text-xs font-bold text-champagne-200">
                {initials}
              </div>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-xs font-semibold text-white">
                  {profile?.full_name}
                </p>
                <p className="truncate text-[10px] uppercase tracking-wider text-slate-400">
                  {profile?.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                title="Sign out"
                className="rounded-md p-1.5 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signOut()}
              title="Sign out"
              className="flex w-full justify-center rounded-lg p-2 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-stone-950/65 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-[268px] max-w-[85vw] flex-col bg-[var(--bg-sidebar)] text-white shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-white/[0.08] px-4">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="sm" brandName={brandName} />
                <span className="font-display text-sm font-bold">{brandName}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavSections(true)}
            <div className="border-t border-white/[0.08] p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{profile?.full_name}</p>
                <p className="text-[10px] uppercase tracking-wider text-slate-400">{profile?.role}</p>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-rose-500/20 hover:text-rose-200"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] md:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden sm:inline text-xs font-medium text-[var(--text-muted)]">
                {brandName}
              </span>
              <span className="hidden sm:inline text-xs text-[var(--text-muted)]">/</span>
              <h1 className="truncate font-display text-sm sm:text-base font-semibold text-[var(--text-primary)]">
                {isOwner && currentNav.id === 'my-wallet'
                  ? t('nav.managerCash', 'Manager Cash')
                  : t(`nav.${currentNav.id}`, currentNav.label)}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher variant="surface" />
            {hasPermission('can_create_bookings') && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setQuickBookingOpen(true)}
              >
                <span className="hidden sm:inline">{t('common.newBooking')}</span>
                <span className="sm:hidden">{t('common.book')}</span>
              </Button>
            )}
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              title={
                pendingAccessCount > 0
                  ? `${pendingAccessCount} pending access request(s)`
                  : 'Alerts'
              }
            >
              <Bell className="h-4 w-4" />
              {pendingAccessCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {pendingAccessCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleThemeToggle()}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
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

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <div key={location.pathname} className="animate-me-fade-up">
            {children}
          </div>
        </main>
      </div>

      <QuickBookingModal open={quickBookingOpen} onClose={() => setQuickBookingOpen(false)} />
      <MoinAssistantWidget />
    </div>
  );
}
