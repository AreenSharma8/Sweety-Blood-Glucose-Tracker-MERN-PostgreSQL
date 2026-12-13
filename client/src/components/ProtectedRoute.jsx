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
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
