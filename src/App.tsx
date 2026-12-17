import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { LoginPage } from './pages/login/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboard } from './pages/admin/Dashboard';
import { FinanceDashboard } from './pages/finance/Dashboard';
import { PresidentDashboard } from './pages/president/Dashboard';
import { AdminUsersPage } from './pages/admin/UsersPage';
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
import { FinanceDonationsPage } from './pages/finance/DonationsPage';
import { FinanceDonationFormPage } from './pages/finance/DonationFormPage';
import { FinanceAidPage } from './pages/finance/AidPage';
import { FinanceAidFormPage } from './pages/finance/AidFormPage';
import { FinanceStatementsPage } from './pages/finance/StatementsPage';
import { FinanceStatementFormPage } from './pages/finance/StatementFormPage';
import { FinanceSummaryPage } from './pages/finance/SummaryPage';
import { PresidentDonationsPage } from './pages/president/DonationsPage';
import { PresidentDonationDetailPage } from './pages/president/DonationDetailPage';
import { PresidentAidPage } from './pages/president/AidPage';
import { PresidentAidDetailPage } from './pages/president/AidDetailPage';
import { PresidentStatementsPage } from './pages/president/StatementsPage';
import { PresidentStatementDetailPage } from './pages/president/StatementDetailPage';
import { PresidentSummaryPage } from './pages/president/SummaryPage';
import { PresidentAuditPage } from './pages/president/AuditPage';
import { RoleOutlet, RoleLayout } from './components/layout/Layout';
import { LoadingSpinner } from './components/ui/LoadingSpinner';

// ============================================================================
// Route Protection Components
// ============================================================================

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner message="Checking authentication..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RequireRole({ allowedRoles, children }: { allowedRoles: ('admin' | 'finance' | 'president')[]; children: React.ReactNode }) {
  const { profile, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner message="Loading permissions..." />;
  }

  if (!profile || !allowedRoles.includes(profile.role)) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

// ============================================================================
// Layout Wrappers
// ============================================================================

function AdminRoutes() {
  return (
    <RequireRole allowedRoles={['admin']}>
      <RoleLayout allowedRoles={['admin']} title="Administrator Dashboard">
        <Routes>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="audit" element={<AdminAuditPage />} />
          <Route path="deletions" element={<AdminDeletionsPage />} />
          <Route path="donations" element={<AdminDonationsPage />} />
          <Route path="donations/:id" element={<AdminDonationDetailPage />} />
          <Route path="welfare-aid" element={<AdminAidPage />} />
          <Route path="welfare-aid/:id" element={<AdminAidDetailPage />} />
          <Route path="statements" element={<AdminStatementsPage />} />
          <Route path="statements/:id" element={<AdminStatementDetailPage />} />
          <Route path="pending-approvals" element={<AdminPendingApprovalsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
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
          <Route path="donations" element={<FinanceDonationsPage />} />
          <Route path="donations/new" element={<FinanceDonationFormPage />} />
          <Route path="aid" element={<FinanceAidPage />} />
          <Route path="aid/new" element={<FinanceAidFormPage />} />
          <Route path="statements" element={<FinanceStatementsPage />} />
          <Route path="statements/new" element={<FinanceStatementFormPage />} />
          <Route path="summary" element={<FinanceSummaryPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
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
          <Route path="donations" element={<PresidentDonationsPage />} />
          <Route path="donations/:id" element={<PresidentDonationDetailPage />} />
          <Route path="aid" element={<PresidentAidPage />} />
          <Route path="aid/:id" element={<PresidentAidDetailPage />} />
          <Route path="statements" element={<PresidentStatementsPage />} />
          <Route path="statements/:id" element={<PresidentStatementDetailPage />} />
          <Route path="summary" element={<PresidentSummaryPage />} />
          <Route path="audit" element={<PresidentAuditPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="" element={<Navigate to="dashboard" replace />} />
        </Routes>
      </RoleLayout>
    </RequireRole>
  );
}

// ============================================================================
// Main App Component
// ============================================================================

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner message="Loading application..." />;
  }

  return (
    <Routes>
      {/* Public login */}
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />

      {/* Protected routes - redirect to role-specific dashboard */}
      <Route
        path="/"
        element={
          <RequireAuth>
            <Navigate to="/dashboard" replace />
          </RequireAuth>
        }
      />

      {/* Admin routes */}
      <Route path="/admin/*" element={<AdminRoutes />} />

      {/* Finance routes */}
      <Route path="/finance/*" element={<FinanceRoutes />} />

      {/* President routes */}
      <Route path="/president/*" element={<PresidentRoutes />} />

      {/* Profile (accessible to all roles) */}
      <Route
        path="/profile"
        element={
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        }
      />

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return <AppRoutes />;
}