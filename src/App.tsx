import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/shared/ProtectedRoute';
import { OpeningVideoIntro } from './components/shared/OpeningVideoIntro';
import { AppLayout } from './components/layout/AppLayout';
import { useAuth } from './contexts/AuthContext';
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
  return <PresentationsPage />;
}

function StaffPortalShell() {
  return <StaffPortalPage />;
}

export default function App() {
  const { isPresenter, isStaffUser } = useAuth();

  return (
    <>
      <OpeningVideoIntro />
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
    </>
  );
}
