import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Layers, Lock, Mail, User } from 'lucide-react';
import { Badge, Button, Input } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const registerUser = useAuthStore((s) => s.register);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError(null);
    try {
      await registerUser(values.fullName, values.email, values.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Registration failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F4F7FC] spatial-grid-backdrop flex items-center justify-center px-4 py-10">
      <div className="glass-overlay w-full max-w-md rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] text-[#080D18]">
              <Layers className="h-5 w-5" />
            </div>
            <span className="text-sm font-extrabold tracking-[0.06em]">
              STAFORRA <span className="text-[#43D9FF]">SPATIAL</span>
            </span>
          </Link>
          <Badge variant="outline">Employee Role</Badge>
        </div>

        <div>
          <h1 className="text-2xl font-bold">Create Enterprise Account</h1>
          <p className="mt-1 text-xs text-[#91A0B7]">
            New accounts default to the EMPLOYEE RBAC role. Admins can elevate permissions in Settings.
          </p>
        </div>

        {serverError && (
          <div className="rounded-xl border border-[#FF647C]/40 bg-[#FF647C]/12 px-4 py-3 text-xs text-[#FFB3BF]">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Full Name"
            placeholder="Alex Rivera"
            leadingIcon={<User className="h-4 w-4" />}
            error={errors.fullName?.message}
            {...register('fullName')}
          />
          <Input
            label="Work Email"
            type="email"
            placeholder="alex@staffora.io"
            leadingIcon={<Mail className="h-4 w-4" />}
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Password"
            type="password"
            placeholder="Minimum 8 characters"
            leadingIcon={<Lock className="h-4 w-4" />}
            error={errors.password?.message}
            {...register('password')}
          />
          <Button type="submit" variant="primary" className="w-full h-11" loading={isSubmitting}>
            Create Account
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="flex items-center justify-between border-t border-[rgba(148,163,204,0.14)] pt-4 text-xs text-[#91A0B7]">
          <span>Already have an account?</span>
          <Link to="/login" className="font-semibold text-[#43D9FF] hover:underline">
            Sign in →
          </Link>
        </div>
      </div>
    </div>
  );
}
