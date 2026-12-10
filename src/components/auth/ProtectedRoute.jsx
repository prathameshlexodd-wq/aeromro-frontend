import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-canvas flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-slate-400 text-sm">
          <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
          <span>Verifying session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles !== undefined) {
    const userRole = String(user?.role || '').trim().toUpperCase();
    const isValidArray = Array.isArray(allowedRoles) && allowedRoles.length > 0;
    const normalizedAllowed = isValidArray
      ? allowedRoles.map((r) => String(r).trim().toUpperCase())
      : [];

    if (!isValidArray || !normalizedAllowed.includes(userRole)) {
      return (
        <div className="min-h-screen bg-surface-canvas flex items-center justify-center p-6">
          <div className="bg-surface-card border border-slate-800 rounded-lg p-6 max-w-md w-full">
            <div className="flex items-center gap-2 text-rose-400 mb-2">
              <ShieldAlert className="w-5 h-5" strokeWidth={1.75} />
              <h2 className="text-base font-semibold text-slate-100">Access Restricted</h2>
            </div>
            <p className="text-sm text-slate-400">
              Your role (<span className="font-mono text-slate-200">{userRole || 'UNKNOWN'}</span>) does not have permission to view this section.
            </p>
          </div>
        </div>
      );
    }
  }

  return children;
}