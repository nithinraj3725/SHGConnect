import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function getHomeRouteForRole(role) {
  return role === 'member' ? '/member-dashboard' : '/dashboard';
}

/**
 * Protects internal routes from unauthenticated access and enforces role separation.
 */
export function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, currentUser } = useAuth();
  const location = useLocation();

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
  }

  return <Outlet />;
}

/**
 * Redirects already-authenticated users away from public auth screens to their dashboard.
 */
export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, currentUser } = useAuth();

  if (isAuthenticated && currentUser) {
    return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
  }

  return children;
}
