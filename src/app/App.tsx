import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin } from './components/AdminLogin';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Toasts } from './components/brand/Toasts';
import { Loader } from './components/brand/Loader';
import { ConfirmProvider } from './components/brand/Confirm';
import DashboardOverviewModule from './components/admin/DashboardOverview';
import AnalyticsModule from './components/admin/AnalyticsModule';
import UserManagementModule from './components/admin/UserManagement';
import QuestionsModule from './components/admin/QuestionsModule';
import JobsModule from './components/admin/JobsModule';
import InterviewsModule from './components/admin/InterviewsModule';
import EmployeesModule from './components/admin/EmployeesModule';
import EmployeeRecord from './components/admin/EmployeeRecord';
import SettingsModule from './components/admin/SettingsModule';
import CertificatesModule from './components/admin/CertificatesModule';
import PaymentsModule from './components/admin/PaymentsModule';
import { isOn, type Feature } from './lib/features';

// The course editor is large, so it is fetched when Training is opened.
const TrainingModule = lazy(() => import('./components/admin/TrainingModule'));

// Admin Protected Route
const AdminRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { user,loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <Loader full label="Opening Workervet" />
    );
  }
  if (user?.role !== 'admin') {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  return children;
};

// A screen whose backend is not built yet: its address goes back to the dashboard.
const Flagged = ({ feature, children }: { feature: Feature; children: React.ReactElement }) =>
  isOn(feature) ? children : <Navigate to="/admin" replace />;

function AppContent() {
  const { logout } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin" replace />} />
      {/* Admin Routes */}
      <Route path="/login" element={<AdminLogin />} />
      {/* The old address, still in emails already sent. */}
      <Route path="/admin/login" element={<Navigate to="/login" replace />} />
      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminDashboard onLogout={logout} />
          </AdminRoute>
        }
      >
        {/* These render inside <Outlet /> */}
        <Route index element={<DashboardOverviewModule />} />
        <Route path="analytics" element={<AnalyticsModule />} />
        <Route path="users" element={<UserManagementModule />} />
        <Route path="questions" element={<QuestionsModule />} />
        <Route path="jobs" element={<JobsModule />} />
        <Route path="interviews" element={<Flagged feature="interviews"><InterviewsModule /></Flagged>} />
        <Route path="employees" element={<Flagged feature="employees"><EmployeesModule /></Flagged>} />
        <Route path="employees/:id" element={<Flagged feature="employees"><EmployeeRecord /></Flagged>} />
        <Route path="training" element={<Flagged feature="training"><Suspense fallback={<Loader label="Opening training" />}><TrainingModule /></Suspense></Flagged>} />
        <Route path="certificates" element={<Flagged feature="certificates"><CertificatesModule /></Flagged>} />
        <Route path="payments" element={<Flagged feature="payments"><PaymentsModule /></Flagged>} />
        <Route path="settings" element={<SettingsModule />} />
      </Route>

      {/* Protected User Routes */}
      
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
    <AuthProvider>
      <Toasts />
        <ConfirmProvider><AppContent /></ConfirmProvider>
    </AuthProvider>
    </BrowserRouter>
  );
}
