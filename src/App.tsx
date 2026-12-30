import { Navigate, Route, Routes } from 'react-router-dom';
import { LogOut, Moon, Sparkles, Sun, UserCheck } from 'lucide-react';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { AppLayout } from './components/layout/AppLayout';
import { useAuth } from './contexts/AuthContext';
import { useTheme } from './contexts/ThemeContext';
import { LoginPage } from './features/auth/LoginPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { CalendarPage } from './features/calendar/CalendarPage';
import { EventsPage } from './features/events/EventsPage';
import { EventWorkspacePage } from './features/events/EventWorkspacePage';
import { EventBuilderPage } from './features/builder/EventBuilderPage';
import { CustomersPage } from './features/customers/CustomersPage';
import { CateringPage } from './features/catering/CateringPage';
import { InventoryListMakerPage } from './features/inventory/InventoryListMakerPage';
import { StaffPage } from './features/staff/StaffPage';
import { StaffPortalPage } from './features/staff/StaffPortalPage';
import { SalariesVadakamPage } from './features/salaries/SalariesVadakamPage';
import { TasksPage } from './features/operations/TasksPage';
import { PartnersPage } from './features/operations/PartnersPage';
import { TransportPage } from './features/operations/TransportPage';
import { ExpensesPage } from './features/finance/ExpensesPage';
import { PaymentsPage } from './features/finance/PaymentsPage';
import { PresentationsPage } from './features/presentations/PresentationsPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { ManagerWalletPage } from './features/manager/ManagerWalletPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { SettingsPage } from './features/settings/SettingsPage';

function PresenterLoungeShell() {
  const { profile, settings, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const brandName = settings?.business_name || 'MOIN EVENTS';

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-600 via-amber-700 to-rose-900 text-sm font-extrabold text-white shadow-sm">
              ME
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-editorial text-base sm:text-lg font-bold tracking-tight whitespace-nowrap">
                  {brandName}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/70 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300 whitespace-nowrap">
                  <Sparkles className="h-3 w-3 shrink-0" /> Presentation Lounge
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-stone-500 dark:text-stone-400 truncate">
                Curated Menus, 3D Plate Studio, Stages &amp; Bespoke Event Packages
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden md:inline text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap">
              Presenter: <strong className="text-stone-800 dark:text-stone-200">{profile?.full_name}</strong>
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-[var(--border-subtle)] p-2 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6">
        <PresentationsPage />
      </main>
    </div>
  );
}

function StaffPortalShell() {
  const { profile, settings, signOut } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const brandName = settings?.business_name || 'MOIN EVENTS';

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-600 via-amber-700 to-rose-900 text-sm font-extrabold text-white shadow-sm">
              ME
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-editorial text-base sm:text-lg font-bold tracking-tight whitespace-nowrap">
                  {brandName}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
                  <UserCheck className="h-3 w-3 shrink-0" /> Staff Portal
                </span>
              </div>
              <p className="hidden sm:block text-[11px] text-stone-500 dark:text-stone-400 truncate">
                My Allocations, Wallet Balance &amp; Earnings
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden md:inline text-xs text-stone-500 dark:text-stone-400 whitespace-nowrap">
              <strong className="text-stone-800 dark:text-stone-200">{profile?.full_name}</strong>
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-[var(--border-subtle)] p-2 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        <StaffPortalPage />
      </main>
    </div>
  );
}

export default function App() {
  const { isPresenter, isStaffUser } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/*"
        element={
          isPresenter ? (
            <ProtectedRoute allowPresenter>
              <Routes>
                <Route path="/presentations" element={<PresenterLoungeShell />} />
                <Route path="*" element={<Navigate to="/presentations" replace />} />
              </Routes>
            </ProtectedRoute>
          ) : isStaffUser ? (
            <ProtectedRoute allowStaff>
              <Routes>
                <Route path="/staff-portal" element={<StaffPortalShell />} />
                <Route path="*" element={<Navigate to="/staff-portal" replace />} />
              </Routes>
            </ProtectedRoute>
          ) : (
            <ProtectedRoute>
              <AppLayout>
                <Routes>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/calendar" element={<CalendarPage />} />
                  <Route path="/events" element={<EventsPage />} />
                  <Route path="/events/:id" element={<EventWorkspacePage />} />
                  <Route path="/builder" element={<EventBuilderPage />} />
                  <Route path="/customers" element={<CustomersPage />} />
                  <Route path="/catering" element={<CateringPage />} />
                  <Route path="/inventory-list" element={<InventoryListMakerPage />} />
                  <Route path="/staff" element={<StaffPage />} />
                  <Route path="/salaries" element={<SalariesVadakamPage />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route path="/partners" element={<PartnersPage />} />
                  <Route path="/transport" element={<TransportPage />} />
                  <Route
                    path="/expenses"
                    element={
                      <ProtectedRoute ownerOnly>
                        <ExpensesPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/payments" element={<PaymentsPage />} />
                  <Route path="/my-wallet" element={<ManagerWalletPage />} />
                  <Route
                    path="/reports"
                    element={
                      <ProtectedRoute ownerOnly>
                        <ReportsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppLayout>
            </ProtectedRoute>
          )
        }
      />
    </Routes>
  );
}
