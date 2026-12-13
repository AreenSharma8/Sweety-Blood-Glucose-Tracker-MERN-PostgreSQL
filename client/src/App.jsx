import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestRoute, ProtectedRoute, RoleRoute } from './components/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ReadingsPage from './pages/ReadingsPage';
import PatientsPage from './pages/PatientsPage';

// Report pages pull in the charting library; load them only when opened.
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const PatientLayout = lazy(() => import('./pages/doctor/PatientLayout'));
const PatientOverviewPage = lazy(() => import('./pages/doctor/PatientOverviewPage'));
const PatientReportsTab = lazy(() => import('./pages/doctor/PatientReportsTab'));
const PatientLogbookPage = lazy(() => import('./pages/doctor/PatientLogbookPage'));

const withSuspense = (element) => (
  <Suspense fallback={<p className="page-loading">Loading reports…</p>}>{element}</Suspense>
);

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route element={<RoleRoute role="PATIENT" />}>
            <Route path="/" element={<ReadingsPage />} />
            <Route path="/reports" element={withSuspense(<ReportsPage />)} />
          </Route>
          <Route element={<RoleRoute role="DOCTOR" />}>
            <Route path="/patients" element={<PatientsPage />} />
            <Route path="/patients/:patientId" element={withSuspense(<PatientLayout />)}>
              <Route index element={<PatientOverviewPage />} />
              <Route path="reports" element={<PatientReportsTab />} />
              <Route path="logbook" element={<PatientLogbookPage />} />
            </Route>
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
