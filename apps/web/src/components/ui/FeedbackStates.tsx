import * as React from 'react';
import { AlertOctagon, Inbox, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './Button';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('skeleton-shimmer rounded-[var(--radius-sm)] bg-[#151E30]/70', className)}
    />
  );
}

export function OrbitalSpinner({
  size = 'md',
  label = 'Loading spatial environment…',
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}) {
  const dims = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-12 w-12' : 'h-8 w-8';
  return (
    <div role="status" className={cn('inline-flex flex-col items-center gap-3', className)}>
      <div className={cn('relative', dims)}>
        <span className="absolute inset-0 rounded-full border-2 border-[#7867FF]/20" />
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#7867FF] border-r-[#25D9E8]" />
        <span className="absolute inset-[26%] rounded-full bg-[#7867FF]/35 blur-[2px]" />
      </div>
      {label && <span className="text-xs font-medium text-[#8D9AB2]">{label}</span>}
    </div>
  );
}

export function ProgressBar({
  value,
  max = 100,
  tone = 'primary',
  label,
  className,
}: {
  value: number;
  max?: number;
  tone?: 'primary' | 'cyan' | 'success' | 'warning' | 'danger';
  label?: string;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  const barTone =
    tone === 'cyan'
      ? 'bg-[#25D9E8]'
      : tone === 'success'
        ? 'bg-[#35C98A]'
        : tone === 'warning'
          ? 'bg-[#FFB84D]'
          : tone === 'danger'
            ? 'bg-[#FF5C75]'
            : 'bg-gradient-to-r from-[#7867FF] to-[#25D9E8]';

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#8D9AB2]">{label}</span>
          <span className="font-mono-tech font-medium text-[#F4F6FC]">{Math.round(value)}%</span>
        </div>
      )}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101626] border border-[rgba(148,163,204,0.14)]">
        <div
          className={cn('h-full rounded-full transition-all duration-300', barTone)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'glass-card flex flex-col items-center justify-center rounded-[var(--radius-xl)] px-6 py-12 text-center',
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#7867FF]/35 bg-[#7867FF]/12 text-[#9B8EFF] shadow-[0_0_24px_rgba(120,103,255,0.2)]">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#F4F6FC]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#8D9AB2]">{description}</p>
      {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Spatial Telemetry Interrupted',
  description,
  message,
  code,
  onRetry,
  retryLabel = 'Retry Operation',
  className,
}: {
  title?: string;
  description?: string;
  message?: string;
  code?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  const detailText =
    description ?? message ?? 'An unexpected error occurred while initializing this view.';
  return (
    <div
      role="alert"
      className={cn(
        'glass-card flex flex-col items-center justify-center rounded-[var(--radius-xl)] border-[#FF5C75]/35 px-6 py-10 text-center',
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FF5C75]/45 bg-[#FF5C75]/14 text-[#FF8C9E]">
        <AlertOctagon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#F4F6FC]">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#8D9AB2]">{detailText}</p>
      {code && (
        <span className="font-mono-tech mt-3 rounded-md border border-[#FF5C75]/30 bg-[#FF5C75]/10 px-2.5 py-1 text-[11px] text-[#FF93A4]">
          CODE: {code}
        </span>
      )}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="mt-5">
          <RefreshCw className="h-3.5 w-3.5" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
