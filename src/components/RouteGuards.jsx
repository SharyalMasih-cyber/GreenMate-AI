import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children }) {
  const { user, loading, configured } = useAuth();
  const location = useLocation();
  if (!configured) return <Navigate to="/login" replace state={{ setupRequired: true, from: location }} />;
  if (loading) return <div className="app-loading"><span className="loading-leaf">✳</span><p>Preparing your garden…</p></div>;
  return user ? children : <Navigate to="/login" replace state={{ from: location }} />;
}
export function PublicOnly({ children }) {
  const { user, loading, configured } = useAuth();
  if (loading && configured) return <div className="app-loading"><span className="loading-leaf">✳</span><p>Welcome to GREENMATE…</p></div>;
  return user ? <Navigate to="/dashboard" replace /> : children;
}
