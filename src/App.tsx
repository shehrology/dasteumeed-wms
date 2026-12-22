import { VerificationDashboardPage } from './pages/verification/VerificationDashboardPage';
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { UndoProvider } from './contexts/UndoContext';
import { UndoToast } from './components/ui/UndoToast';
import { LoginPage } from './pages/login/LoginPage';
import { HomePage } from './pages/public/HomePage';
import { ProfilePage } from './pages/ProfilePage';
import { NotificationHistory } from './pages/NotificationHistory';
import { OrganizationInfoPage } from './pages/OrganizationInfoPage';
import { FinancialReportingPage } from './pages/FinancialReportingPage';
import { AdminDashboard } from './pages/admin/Dashboard';
import { FinanceDashboard } from './pages/finance/Dashboard';
import { PresidentDashboard } from './pages/president/Dashboard';
import { PresidentPendingPage } from './pages/president/PendingPage';
import { AdminUsersPage } from './pages/admin/UsersPage';
import { AdminMembersPage } from './pages/admin/DeliveryPersonsPage';
import { AdminCategoriesPage } from './pages/admin/CategoriesPage';
import { AdminSettingsPage } from './pages/admin/SettingsPage';
import { AdminAuditPage } from './pages/admin/AuditPage';
import { AdminDeletionsPage } from './pages/admin/DeletionsPage';
import { AdminDonationsPage } from './pages/admin/DonationsPage';
import { AdminDonationDetailPage } from './pages/admin/DonationDetailPage';
import { AdminAidPage } from './pages/admin/AidPage';
import { AdminAidDetailPage } from './pages/admin/AidDetailPage';
import { AdminStatementsPage } from './pages/admin/StatementsPage';
import { AdminStatementDetailPage } from './pages/admin/StatementDetailPage';
import { AdminPendingApprovalsPage } from './pages/admin/PendingApprovalsPage';
import { AdminSummaryPage } from './pages/admin/SummaryPage';
import { FinanceDonationsPage } from './pages/finance/DonationsPage';
import { FinanceDonationFormPage } from './pages/finance/DonationFormPage';
import { FinanceAidPage } from './pages/finance/AidPage';
import { FinanceAidFormPage } from './pages/finance/AidFormPage';
import { FinanceAidDetailPage } from './pages/finance/AidDetailPage';
import { FinanceStatementsPage } from './pages/finance/StatementsPage';
import { FinanceStatementFormPage } from './pages/finance/StatementFormPage';
import { FinanceSummaryPage } from './pages/finance/SummaryPage';
import { FinancePendingPage } from './pages/finance/PendingPage';
import { PresidentDonationsPage } from './pages/president/DonationsPage';
import { PresidentDonationDetailPage } from './pages/president/DonationDetailPage';
import { PresidentAidPage } from './pages/president/AidPage';
import { PresidentAidDetailPage } from './pages/president/AidDetailPage';
import { PresidentStatementsPage } from './pages/president/StatementsPage';
import { PresidentStatementDetailPage } from './pages/president/StatementDetailPage';
import { PresidentSummaryPage } from './pages/president/SummaryPage';
import { PresidentAuditPage } from './pages/president/AuditPage';
import { RoleLayout } from './components/layout/Layout';
import { LoadingSpinner } from './components/ui/LoadingSpinner';

type AppRole = 'admin' | 'finance' | 'president' | 'verification';

function getRoleDashboardPath(role?: string | null): string | null {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'finance':
      return '/finance/dashboard';
    case 'president':return '/president/dashboard';
    case 'verification':
      return '/verification/dashboard';
    default:
      return null;
  }
}

function is2FAPending(user: { id: string } | null | undefined, profile: any): boolean {
  if (!user || !profile) return false;
  if (!profile.two_factor_enabled) return false;
  try {
    return sessionStorage.getItem('deu_2fa_verified') !== user.id;
  } catch {
    return true;
  }
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner message="Checking authentication..." />;
  }

  if (!user || is2FAPending(user, profile)) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RequireRole({ allowedRoles, children }: { allowedRoles: AppRole[]; children: React.ReactNode }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner message="Loading permissions..." />;
  }

  if (!user || is2FAPending(user, profile)) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return <LoadingSpinner message="Loading role profile..." />;
  }

  const normalizedRole = profile.role;
  const targetDashboard = getRoleDashboardPath(normalizedRole);
  if (!allowedRoles.includes(normalizedRole as AppRole)) {
    return <Navigate to={targetDashboard || '/login'} replace />;
  }

  return <>{children}</>;
}

function DashboardRedirect() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner message="Loading dashboard..." />;
  }

  if (!user || is2FAPending(user, profile)) {
    return <Navigate to="/login" replace />;
  }

  if (!profile) {
    return <LoadingSpinner message="Loading role profile..." />;
  }

  const targetDashboard = getRoleDashboardPath(profile.role);
  if (!targetDashboard) {
    return <Navigate to="/" replace />;
  }

  return <Navigate to={targetDashboard} replace />;
}

function AdminRoutes() {
  return (
    <RequireRole allowedRoles={['admin']}>
      <RoleLayout allowedRoles={['admin']} title="Administrator Dashboard">
        <Routes>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="members" element={<AdminMembersPage />} />
          <Route path="delivery-persons" element={<Navigate to="/admin/members" replace />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="organization-info" element={<OrganizationInfoPage />} />
          <Route path="audit" element={<AdminAuditPage />} />
          <Route path="deletions" element={<AdminDeletionsPage />} />
          <Route path="donations" element={<AdminDonationsPage />} />
          <Route path="donations/:id" element={<AdminDonationDetailPage />} />
          <Route path="welfare-aid" element={<AdminAidPage />} />
          <Route path="welfare-aid/:id" element={<AdminAidDetailPage />} />
          <Route path="statements" element={<AdminStatementsPage />} />
      <Route path="summary" element={<AdminSummaryPage />} />
          <Route path="statements/:id" element={<AdminStatementDetailPage />} />
          <Route path="pending-approvals" element={<AdminPendingApprovalsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="financial-reporting" element={<FinancialReportingPage />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
                    <Route
              path="/verification/*"
              element={
                <RequireRole allowedRoles={['verification']}>
                  <RoleLayout allowedRoles={['verification']} title="Verification Dashboard">
                    <Routes>
                      <Route path="dashboard" element={<VerificationDashboardPage />} />
                      <Route path="organization-info" element={<VerificationDashboardPage />} />
                      <Route path="donations" element={<VerificationDashboardPage />} />
                      <Route path="welfare-aid" element={<VerificationDashboardPage />} />
                      <Route path="statements" element={<VerificationDashboardPage />} />
                      <Route path="summary" element={<VerificationDashboardPage />} />
                      <Route path="financial-reporting" element={<VerificationDashboardPage />} />
                      <Route path="query-history" element={<VerificationDashboardPage />} />
                      <Route path="*" element={<Navigate to="/verification/dashboard" replace />} />
                    </Routes>
                  </RoleLayout>
                </RequireRole>
              }
            />
          </Routes>
      </RoleLayout>
    </RequireRole>
  );
}

function FinanceRoutes() {
  return (
    <RequireRole allowedRoles={['finance']}>
      <RoleLayout allowedRoles={['finance']} title="Finance Dashboard">
        <Routes>
          <Route path="dashboard" element={<FinanceDashboard />} />
      <Route path="members" element={<AdminMembersPage readOnly />} />
      <Route path="organization-info" element={<OrganizationInfoPage />} />
          <Route path="donations" element={<FinanceDonationsPage />} />
          <Route path="donations/new" element={<FinanceDonationFormPage />} />
          <Route path="donations/:id/edit" element={<FinanceDonationFormPage />} />
          <Route path="aid" element={<FinanceAidPage />} />
          <Route path="aid/new" element={<FinanceAidFormPage />} />
          <Route path="aid/:id/edit" element={<FinanceAidFormPage />} />
          <Route path="aid/:id" element={<FinanceAidDetailPage />} />
          <Route path="dashboard/aid/:id" element={<FinanceAidDetailPage />} />
          <Route path="statements" element={<FinanceStatementsPage />} />
          <Route path="statements/new" element={<FinanceStatementFormPage />} />
          <Route path="statements/:id/edit" element={<FinanceStatementFormPage />} />
          <Route path="summary" element={<FinanceSummaryPage />} />
          <Route path="pending" element={<FinancePendingPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="financial-reporting" element={<FinancialReportingPage />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
                    <Route
              path="/verification/*"
              element={
                <RequireRole allowedRoles={['verification']}>
                  <RoleLayout allowedRoles={['verification']} title="Verification Dashboard">
                    <Routes>
                      <Route path="dashboard" element={<VerificationDashboardPage />} />
                      <Route path="organization-info" element={<VerificationDashboardPage />} />
                      <Route path="donations" element={<VerificationDashboardPage />} />
                      <Route path="welfare-aid" element={<VerificationDashboardPage />} />
                      <Route path="statements" element={<VerificationDashboardPage />} />
                      <Route path="summary" element={<VerificationDashboardPage />} />
                      <Route path="financial-reporting" element={<VerificationDashboardPage />} />
                      <Route path="query-history" element={<VerificationDashboardPage />} />
                      <Route path="*" element={<Navigate to="/verification/dashboard" replace />} />
                    </Routes>
                  </RoleLayout>
                </RequireRole>
              }
            />
          </Routes>
      </RoleLayout>
    </RequireRole>
  );
}

function PresidentRoutes() {
  return (
    <RequireRole allowedRoles={['president']}>
      <RoleLayout allowedRoles={['president']} title="President Dashboard">
        <Routes>
          <Route path="dashboard" element={<PresidentDashboard />} />
      <Route path="members" element={<AdminMembersPage readOnly />} />
          <Route path="pending" element={<PresidentPendingPage />} />
          <Route path="donations" element={<PresidentDonationsPage />} />
          <Route path="donations/:id" element={<PresidentDonationDetailPage />} />
          <Route path="aid" element={<PresidentAidPage />} />
          <Route path="aid/:id" element={<PresidentAidDetailPage />} />
          <Route path="statements" element={<PresidentStatementsPage />} />
          <Route path="statements/:id" element={<PresidentStatementDetailPage />} />
          <Route path="summary" element={<PresidentSummaryPage />} />
          <Route path="audit" element={<PresidentAuditPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="organization-info" element={<OrganizationInfoPage />} />
          <Route path="financial-reporting" element={<FinancialReportingPage />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
                    <Route
              path="/verification/*"
              element={
                <RequireRole allowedRoles={['verification']}>
                  <RoleLayout allowedRoles={['verification']} title="Verification Dashboard">
                    <Routes>
                      <Route path="dashboard" element={<VerificationDashboardPage />} />
                      <Route path="organization-info" element={<VerificationDashboardPage />} />
                      <Route path="donations" element={<VerificationDashboardPage />} />
                      <Route path="welfare-aid" element={<VerificationDashboardPage />} />
                      <Route path="statements" element={<VerificationDashboardPage />} />
                      <Route path="summary" element={<VerificationDashboardPage />} />
                      <Route path="financial-reporting" element={<VerificationDashboardPage />} />
                      <Route path="query-history" element={<VerificationDashboardPage />} />
                      <Route path="*" element={<Navigate to="/verification/dashboard" replace />} />
                    </Routes>
                  </RoleLayout>
                </RequireRole>
              }
            />
          </Routes>
      </RoleLayout>
    </RequireRole>
  );
}

function AppRoutes() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner message="Loading application..." />;
  }

  const rolePath = user ? getRoleDashboardPath(profile?.role) : null;

  return (
    <UndoProvider>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/summary" element={<HomePage />} />
      <Route path="/organization-info" element={<HomePage />} />
      <Route path="/donations" element={<HomePage />} />
      <Route path="/welfare-aid" element={<HomePage />} />
      <Route path="/statements" element={<HomePage />} />
      <Route path="/financial-reporting" element={<HomePage />} />
      <Route
        path="/login"
        element={user && rolePath && !is2FAPending(user, profile) ? <Navigate to={rolePath} replace /> : <LoginPage />}
      />
      <Route path="/dashboard" element={<DashboardRedirect />} />
      <Route path="/admin/*" element={<AdminRoutes />} />
      <Route path="/finance/*" element={<FinanceRoutes />} />
      <Route path="/president/*" element={<PresidentRoutes />} />
      <Route
        path="/profile"
        element={
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        }
      />
      <Route path="/notifications" element={<RequireAuth><RoleLayout allowedRoles={['admin', 'finance', 'president']} title="Notification History"><NotificationHistory /></RoleLayout></RequireAuth>} />
      <Route path="*" element={<HomePage />} />
                <Route
              path="/verification/*"
              element={
                <RequireRole allowedRoles={['verification']}>
                  <RoleLayout allowedRoles={['verification']} title="Verification Dashboard">
                    <Routes>
                      <Route path="dashboard" element={<VerificationDashboardPage />} />
                      <Route path="organization-info" element={<VerificationDashboardPage />} />
                      <Route path="donations" element={<VerificationDashboardPage />} />
                      <Route path="welfare-aid" element={<VerificationDashboardPage />} />
                      <Route path="statements" element={<VerificationDashboardPage />} />
                      <Route path="summary" element={<VerificationDashboardPage />} />
                      <Route path="financial-reporting" element={<VerificationDashboardPage />} />
                      <Route path="query-history" element={<VerificationDashboardPage />} />
                      <Route path="*" element={<Navigate to="/verification/dashboard" replace />} />
                    </Routes>
                  </RoleLayout>
                </RequireRole>
              }
            />
          </Routes>
  <UndoToast />
  </UndoProvider>
  );
}

export default function App() {
  return <AppRoutes />;
}






