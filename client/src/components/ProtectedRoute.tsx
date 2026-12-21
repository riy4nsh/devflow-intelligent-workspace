import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { isGlobalAdmin } from '@devflow/shared';
import { LoadingState } from './ui';
import { useAuth } from '../hooks/useAuth';

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: {
  children: ReactNode;
  requireAdmin?: boolean;
}) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <LoadingState label="Restoring session..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && !isGlobalAdmin(user.globalRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
