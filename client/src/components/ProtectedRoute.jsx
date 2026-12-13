import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="page-loading">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

/** Login/register pages: send signed-in users to the app. */
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <p className="page-loading">Loading…</p>;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
}

/** Where each role lands after login. */
export const homeFor = (role) => (role === 'DOCTOR' ? '/patients' : '/');

/** Only lets the given role through; everyone else goes to their own home page. */
export function RoleRoute({ role }) {
  const { user } = useAuth();
  if (user?.role !== role) return <Navigate to={homeFor(user?.role)} replace />;
  return <Outlet />;
}
