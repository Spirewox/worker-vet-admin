import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin } from './components/AdminLogin';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastContainer } from 'react-toastify';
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
    return <Navigate to="/admin/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  return children;
};

function AppContent() {
  const { logout } = useAuth();

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/admin" replace />} />
      {/* Admin Routes */}
      <Route path="/admin/login" element={<AdminLogin />} />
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
        <Route path="interviews" element={<InterviewsModule />} />
        <Route path="employees" element={<EmployeesModule />} />
        <Route path="employees/:id" element={<EmployeeRecord />} />
        <Route path="training" element={<Suspense fallback={<Loader label="Opening training" />}><TrainingModule /></Suspense>} />
        <Route path="certificates" element={<CertificatesModule />} />
        <Route path="payments" element={<PaymentsModule />} />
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
      <ToastContainer position="bottom-right" />
        <ConfirmProvider><AppContent /></ConfirmProvider>
    </AuthProvider>
    </BrowserRouter>
  );
}
