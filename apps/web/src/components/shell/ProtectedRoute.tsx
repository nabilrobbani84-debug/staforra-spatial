import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { OrbitalSpinner } from '@/components/ui';
import { connectRealtime, disconnectRealtime } from '@/lib/realtime';
import { useAuthStore } from '@/stores/authStore';

export function ProtectedRoute() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const initialized = useAuthStore((s) => s.initialized);
  const bootstrapSession = useAuthStore((s) => s.bootstrapSession);

  useEffect(() => {
    if (!initialized) {
      void bootstrapSession();
    }
  }, [initialized, bootstrapSession]);

  useEffect(() => {
    if (accessToken) {
      connectRealtime(accessToken, queryClient);
      return () => disconnectRealtime();
    }
    return undefined;
  }, [accessToken, queryClient]);

  if (!initialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#080D18] text-[#F4F7FC]">
        <OrbitalSpinner label="Verifying enterprise session…" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <Outlet />;
}
