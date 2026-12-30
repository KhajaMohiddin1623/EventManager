import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, Database } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { PermissionKey } from '../../types/database';
import { supabaseConfigError } from '../../lib/supabase';
import { Button } from '../ui/Button';

export function ProtectedRoute({
  children,
  requiredPermission,
  ownerOnly = false,
  allowPresenter = false,
  allowStaff = false,
}: {
  children: ReactNode;
  requiredPermission?: PermissionKey;
  ownerOnly?: boolean;
  allowPresenter?: boolean;
  allowStaff?: boolean;
}) {
  const {
    isConfigured,
    loading,
    session,
    profile,
    authError,
    signOut,
    hasPermission,
    isOwner,
    isPresenter,
    isStaffUser,
  } = useAuth();
  const location = useLocation();

  if (!isConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-6">
        <div className="max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 shadow-lg">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400">
            <Database className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            MOIN EVENTS — Backend Setup Required
          </h1>
          {supabaseConfigError && (
            <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {supabaseConfigError}
            </p>
          )}
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Supabase environment variables are not configured yet. Copy{' '}
            <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
              .env.example
            </code>{' '}
            to{' '}
            <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
              .env.local
            </code>{' '}
            and set{' '}
            <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
              VITE_SUPABASE_URL
            </code>{' '}
            and{' '}
            <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
              VITE_SUPABASE_ANON_KEY
            </code>
            , then apply the SQL migrations in{' '}
            <code className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs">
              supabase/migrations/
            </code>
            .
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-amber-700 border-t-transparent" />
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Preparing MOIN EVENTS Studio...
          </p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!profile || !profile.is_active) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-app)] p-6">
        <div className="max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-7 text-center shadow-lg space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Waiting for Owner Approval
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {authError
              ? `Profile error: ${authError}`
              : profile
                ? `Hi ${profile.full_name}, your ${profile.role.toUpperCase()} account (${profile.email}) is registered and pending approval from the MOIN EVENTS Owner.`
                : 'Your account is pending activation by the MOIN EVENTS Owner.'}
          </p>
          <div className="pt-2 flex justify-center">
            <Button variant="outline" onClick={() => void signOut()}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isPresenter && !allowPresenter) {
    return <Navigate to="/presentations" replace />;
  }

  if (isStaffUser && !allowStaff) {
    return <Navigate to="/staff-portal" replace />;
  }

  if ((ownerOnly && !isOwner) || (requiredPermission && !hasPermission(requiredPermission))) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 h-8 w-8 text-rose-600" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Permission Required
        </h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          You do not have permission to access this module. Contact the Owner to request access.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
