import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from '../ui/EmptyState';

export function getHomeRouteForRole(role) {
  return role === 'member' ? '/member-dashboard' : '/dashboard';
}

/**
 * Protects internal routes from unauthenticated access and enforces role separation.
 */
export function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, currentUser, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return <LoadingState message="Restoring your secure session..." />;
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return (
      <Navigate
        to={getHomeRouteForRole(currentUser.role)}
        state={{ accessDenied: true }}
        replace
      />
    );
  }

  return <Outlet />;
}

/**
 * Redirects already-authenticated users away from public auth screens to their dashboard.
 */
export function PublicOnlyRoute({ children }) {
  const { isAuthenticated, currentUser, authLoading } = useAuth();

  if (authLoading) {
    return <LoadingState message="Restoring your secure session..." />;
  }

  if (isAuthenticated && currentUser) {
    return <Navigate to={getHomeRouteForRole(currentUser.role)} replace />;
  }

  return children;
}
