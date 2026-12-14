import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, KeyRound, Layers, Lock, Mail, ShieldCheck } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui';
import { ApiError, IS_STATIC_PREVIEW } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';

const loginSchema = z.object({
  email: z.string().email('Enter a valid enterprise email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { role: 'Super Admin', email: 'admin@staffora.io', badge: 'Full Control' },
  { role: 'HR Admin', email: 'hr@staffora.io', badge: 'People & Orgs' },
  { role: 'Resource Mgr', email: 'resource@staffora.io', badge: 'Allocations' },
  { role: 'Project Mgr', email: 'pm@staffora.io', badge: 'Projects' },
  { role: 'Dept Manager', email: 'dept@staffora.io', badge: 'Dept Scope' },
  { role: 'Employee', email: 'employee@staffora.io', badge: 'Self View' },
] as const;

export function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const pushToast = useNotificationStore((s) => s.pushToast);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'admin@staffora.io', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      pushToast({
        title: `Welcome back, ${user.fullName}`,
        description: `Authenticated as ${user.roles.join(', ')}`,
        severity: 'SUCCESS',
        category: 'SYSTEM',
        recordInCenter: false,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to sign in. Verify the API server is running.');
      }
    }
  };

  const quickLogin = async (email: string) => {
    setValue('email', email);
    setValue('password', 'Staffora2026!');
    await onSubmit({ email, password: 'Staffora2026!' });
  };

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F4F7FC] spatial-grid-backdrop flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
        {/* Left Enterprise Identity */}
        <div className="lg:col-span-6 space-y-5">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] text-[#080D18] shadow-[0_0_24px_rgba(67,217,255,0.35)]">
              <Layers className="h-5 w-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-extrabold tracking-[0.06em]">STAFORRA</span>
                <span className="font-mono-tech text-xs font-semibold text-[#43D9FF]">SPATIAL</span>
              </div>
              <p className="text-[11px] text-[#91A0B7]">3D Workforce Intelligence Command Center</p>
            </div>
          </Link>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl leading-tight">
            Enterprise Access to Your{' '}
            <span className="bg-gradient-to-r from-[#43D9FF] to-[#8B7CFF] bg-clip-text text-transparent">
              Spatial Digital Twin
            </span>
          </h1>
          <p className="text-sm text-[#91A0B7] leading-relaxed max-w-lg">
            Authenticate with role-based access control verified on the backend. Every capacity
            calculation, allocation check, conflict alert, and 3D node syncs directly with PostgreSQL.
          </p>

          {/* Seeded Role Accounts for Real Backend RBAC Evaluation */}
          <div className="glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F4F7FC]">
                <ShieldCheck className="h-4 w-4 text-[#31D6A0]" />
                Role-Based Access Demo Accounts
              </span>
              <span className="font-mono-tech text-[10px] text-[#91A0B7]">Pass: Staffora2026!</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void quickLogin(acc.email)}
                  className="flex items-center justify-between rounded-lg border border-[rgba(148,163,204,0.16)] bg-[#101827]/90 px-3 py-2 text-left transition-all hover:border-[#43D9FF]/50 hover:bg-[#162235] cursor-pointer disabled:opacity-50"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F4F7FC]">{acc.role}</p>
                    <p className="font-mono-tech truncate text-[10px] text-[#91A0B7]">{acc.email}</p>
                  </div>
                  <Badge variant="outline">{acc.badge}</Badge>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Login Card */}
        <div className="lg:col-span-6">
          <div className="glass-overlay rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <Badge variant={IS_STATIC_PREVIEW ? 'warning' : 'cyan'} dot>
                {IS_STATIC_PREVIEW
                  ? 'Firebase Hosting Interactive Preview (Client Sandbox)'
                  : 'JWT + Rotating HttpOnly Cookie Auth'}
              </Badge>
              <h2 className="mt-3 text-xl font-bold text-[#F4F7FC]">Sign in to Staforra Spatial</h2>
              <p className="mt-1 text-xs text-[#91A0B7]">
                Enter your enterprise credentials or select a seeded RBAC persona on the left.
              </p>
            </div>

            {serverError && (
              <div
                role="alert"
                className="rounded-xl border border-[#FF647C]/40 bg-[#FF647C]/12 px-4 py-3 text-xs text-[#FFB3BF]"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Input
                label="Work Email"
                type="email"
                placeholder="admin@staffora.io"
                leadingIcon={<Mail className="h-4 w-4" />}
                error={errors.email?.message}
                {...register('email')}
              />

              <Input
                label="Password"
                type="password"
                placeholder="Enter your password"
                leadingIcon={<Lock className="h-4 w-4" />}
                error={errors.password?.message}
                {...register('password')}
              />

              <Button
                type="submit"
                variant="primary"
                className="w-full h-11 text-sm"
                loading={isSubmitting}
              >
                <KeyRound className="h-4 w-4" />
                Sign In to Command Center
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="flex items-center justify-between border-t border-[rgba(148,163,204,0.14)] pt-4 text-xs text-[#91A0B7]">
              <span>New team member?</span>
              <Link to="/register" className="font-semibold text-[#43D9FF] hover:underline">
                Create Employee Account →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
