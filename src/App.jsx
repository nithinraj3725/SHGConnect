import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { SHGProvider } from './context/SHGContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute, PublicOnlyRoute, getHomeRouteForRole } from './components/auth/ProtectedRoute';
import { DashboardLayout } from './layouts/DashboardLayout';
import { MemberLayout } from './layouts/MemberLayout';

import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { MembersPage } from './pages/MembersPage';
import { MemberDetailPage } from './pages/MemberDetailPage';
import { SavingsPage } from './pages/SavingsPage';
import { LoansPage } from './pages/LoansPage';
import { LoanDetailPage } from './pages/LoanDetailPage';
import { RepaymentsPage } from './pages/RepaymentsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { MemberDashboardPage } from './pages/MemberDashboardPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { MemberReportsPage } from './pages/MemberReportsPage';
import { LoadingState } from './components/ui/EmptyState';

function EntryRedirect() {
  const { isAuthenticated, currentUser, authLoading } = useAuth();
  if (authLoading) {
    return <LoadingState message="Restoring your secure session..." />;
  }
  return (
    <Navigate
      to={isAuthenticated ? getHomeRouteForRole(currentUser.role) : '/login'}
      replace
    />
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<EntryRedirect />} />

      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <PublicOnlyRoute>
            <ForgotPasswordPage />
          </PublicOnlyRoute>
        }
      />

      {/* Administrative pages are accessible only to authenticated admins. */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/members" element={<MembersPage />} />
          <Route path="/members/:memberId" element={<MemberDetailPage />} />
          <Route path="/savings" element={<SavingsPage />} />
          <Route path="/loans" element={<LoansPage />} />
          <Route path="/loans/:loanId" element={<LoanDetailPage />} />
          <Route path="/repayments" element={<RepaymentsPage />} />
          <Route path="/transactions" element={<TransactionsPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/ai-assistant" element={<AIAssistantPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      {/* Members receive a separate portal and cannot enter admin routes. */}
      <Route element={<ProtectedRoute allowedRoles={['member']} />}>
        <Route element={<MemberLayout />}>
          <Route path="/member-dashboard" element={<MemberDashboardPage />} />
          <Route path="/member-ai-assistant" element={<AIAssistantPage />} />
          <Route path="/member-reports" element={<MemberReportsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<EntryRedirect />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <SHGProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </SHGProvider>
    </ToastProvider>
  );
}
