import { VerificationDashboardPage } from './pages/verification/VerificationDashboardPage';
import { VerificationQueryHistoryPage } from './pages/verification/QueryHistoryPage';
import React, { Suspense, lazy } from 'react';
const PdfStudioPage = lazy(() => import('./modules/pdf-studio/PdfStudioPage'));
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { UndoProvider } from './contexts/UndoContext';
import { UndoToast } from './components/ui/UndoToast';
import { LoginPage } from './pages/login/LoginPage';
import { ResetPasswordPage } from './pages/login/ResetPasswordPage';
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

type AppRole = 'admin' | 'finance_officer' | 'president' | 'verification' | 'information_secretary' | 'chairman_committee';

function getRoleDashboardPath(role?: string | null): string | null {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'finance_officer':
      return '/finance_officer/dashboard';
    case 'president':
      return '/president/dashboard';
    case 'verification':
      return '/verification/dashboard';
    case 'information_secretary':
      return '/information_secretary/dashboard';
    case 'chairman_committee':
      return '/chairman_committee/dashboard';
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
          <Route path="statements/:id/view" element={<AdminStatementDetailPage />} />
          <Route path="pending-approvals" element={<AdminPendingApprovalsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="financial-reporting" element={<FinancialReportingPage />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Routes>
      </RoleLayout>
    </RequireRole>
  );
}

function FinanceRoutes() {
  return (
    <RequireRole allowedRoles={['finance_officer']}>
      <RoleLayout allowedRoles={['finance_officer']} title="Finance Dashboard">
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
        </Routes>
      </RoleLayout>
    </RequireRole>
  );
}

function VerificationRoutes() {
  return (
    <RequireRole allowedRoles={['verification']}>
      <RoleLayout allowedRoles={['verification']} title="Verification Dashboard">
        <Routes>
          <Route path="dashboard" element={<PresidentDashboard />} />
          <Route path="organization-info" element={<OrganizationInfoPage />} />
          <Route path="donations" element={<PresidentDonationsPage />} />
          <Route path="donations/:id" element={<PresidentDonationDetailPage />} />
          <Route path="welfare-aid" element={<PresidentAidPage />} />
          <Route path="welfare-aid/:id" element={<PresidentAidDetailPage />} />
          <Route path="aid" element={<PresidentAidPage />} />
          <Route path="aid/:id" element={<PresidentAidDetailPage />} />
          <Route path="statements" element={<PresidentStatementsPage />} />
          <Route path="statements/:id" element={<PresidentStatementDetailPage />} />
          <Route path="summary" element={<PresidentSummaryPage />} />
          <Route path="financial-reporting" element={<FinancialReportingPage />} />
          <Route path="query" element={<VerificationQueryHistoryPage activeOnly />} />
          <Route path="query-history" element={<VerificationQueryHistoryPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Routes>
      </RoleLayout>
    </RequireRole>
  );
}

function InformationSecretaryRoutes() {
  return (
    <RequireRole allowedRoles={['information_secretary']}>
      <RoleLayout allowedRoles={['information_secretary']} title="Information Secretary Dashboard">
        <Routes>
          <Route path="dashboard" element={<PresidentDashboard />} />
          <Route path="organization-info" element={<OrganizationInfoPage />} />
          <Route path="donations" element={<PresidentDonationsPage />} />
          <Route path="donations/:id" element={<PresidentDonationDetailPage />} />
          <Route path="welfare-aid" element={<PresidentAidPage />} />
          <Route path="welfare-aid/:id" element={<PresidentAidDetailPage />} />
          <Route path="aid" element={<PresidentAidPage />} />
          <Route path="aid/:id" element={<PresidentAidDetailPage />} />
          <Route path="statements" element={<PresidentStatementsPage />} />
          <Route path="statements/:id" element={<PresidentStatementDetailPage />} />
          <Route path="summary" element={<PresidentSummaryPage />} />
          <Route path="financial-reporting" element={<FinancialReportingPage />} />
          <Route path="query" element={<VerificationQueryHistoryPage activeOnly />} />
          <Route path="query-history" element={<VerificationQueryHistoryPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
        </Routes>
      </RoleLayout>
    </RequireRole>
  );
}

function ChairmanCommitteeRoutes() {
  return (
    <RequireRole allowedRoles={['chairman_committee']}>
      <RoleLayout allowedRoles={['chairman_committee']} title="Chairman Committee Dashboard">
        <Routes>
          <Route path="dashboard" element={<PresidentDashboard />} />
          <Route path="organization-info" element={<OrganizationInfoPage />} />
          <Route path="donations" element={<PresidentDonationsPage />} />
          <Route path="donations/:id" element={<PresidentDonationDetailPage />} />
          <Route path="welfare-aid" element={<PresidentAidPage />} />
          <Route path="welfare-aid/:id" element={<PresidentAidDetailPage />} />
          <Route path="aid" element={<PresidentAidPage />} />
          <Route path="aid/:id" element={<PresidentAidDetailPage />} />
          <Route path="statements" element={<PresidentStatementsPage />} />
          <Route path="statements/:id" element={<PresidentStatementDetailPage />} />
          <Route path="summary" element={<PresidentSummaryPage />} />
          <Route path="financial-reporting" element={<FinancialReportingPage />} />
          <Route path="query" element={<VerificationQueryHistoryPage activeOnly />} />
          <Route path="query-history" element={<VerificationQueryHistoryPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationHistory />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
          <Route path="*" element={<Navigate to="dashboard" replace />} />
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
        <Route path="/home" element={<HomePage />} />
        <Route path="/summary" element={<HomePage />} />
        <Route path="/organization-info" element={<HomePage />} />
        <Route path="/about" element={<HomePage />} />
        <Route path="/contact" element={<HomePage />} />
        <Route path="/donations" element={<HomePage />} />
        <Route path="/welfare-aid" element={<HomePage />} />
        <Route path="/statements" element={<HomePage />} />
        <Route path="/financial-reporting" element={<HomePage />} />
        <Route
          path="/login"
          element={user && rolePath && !is2FAPending(user, profile) ? <Navigate to={rolePath} replace /> : <LoginPage />}
        />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/dashboard" element={<DashboardRedirect />} />
        <Route path="/admin/*" element={<AdminRoutes />} />
        <Route path="/finance_officer/*" element={<FinanceRoutes />} />
        <Route path="/president/*" element={<PresidentRoutes />} />
        <Route path="/verification/*" element={<VerificationRoutes />} />
        <Route path="/information_secretary/*" element={<InformationSecretaryRoutes />} />
        <Route path="/chairman_committee/*" element={<ChairmanCommitteeRoutes />} />
                <Route
          path="/pdf-studio/*"
          element={
            <RequireRole allowedRoles={['admin', 'finance_officer', 'president', 'information_secretary', 'chairman_committee']}>
              <Suspense fallback={<LoadingSpinner message="Loading PDF Studio..." />}>
                <PdfStudioPage />
              </Suspense>
            </RequireRole>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route
          path="/notifications"
          element={
            <RequireAuth>
              <RoleLayout allowedRoles={['admin', 'finance_officer', 'president', 'verification', 'information_secretary', 'chairman_committee']} title="Notification History">
                <NotificationHistory />
              </RoleLayout>
            </RequireAuth>
          }
        />
        <Route path="*" element={<HomePage />} />
      </Routes>
      <UndoToast />
    </UndoProvider>
  );
}

export default function App() {
  return <AppRoutes />;
}



