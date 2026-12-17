import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { canAccessPath, normalizeRole } from '../utils/roles.js';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace />;

  const userRole = normalizeRole(user.role);
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    return <Navigate to="/" replace />;
  }

  if (!canAccessPath(user, location.pathname)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
