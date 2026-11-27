import * as React from 'react';
import { cn } from '@/lib/cn';

export interface DataCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
  value?: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  accent?: 'primary' | 'cyan' | 'success' | 'warning' | 'danger' | 'none';
  interactive?: boolean;
  footer?: React.ReactNode;
}

const ACCENT_BAR: Record<NonNullable<DataCardProps['accent']>, string> = {
  primary: 'from-[#7867FF]/90 via-[#7867FF]/35 to-transparent',
  cyan: 'from-[#25D9E8]/90 via-[#25D9E8]/35 to-transparent',
  success: 'from-[#35C98A]/90 via-[#35C98A]/35 to-transparent',
  warning: 'from-[#FFB84D]/90 via-[#FFB84D]/35 to-transparent',
  danger: 'from-[#FF5C75]/90 via-[#FF5C75]/35 to-transparent',
  none: 'from-transparent to-transparent',
};

export function DataCard({
  title,
  subtitle,
  value,
  badge,
  action,
  icon,
  accent = 'primary',
  interactive = false,
  footer,
  className,
  children,
  ...props
}: DataCardProps) {
  return (
    <div
      className={cn(
        'glass-card relative overflow-hidden rounded-[var(--radius-lg)] p-4 sm:p-5 transition-all duration-200',
        interactive &&
          'cursor-pointer hover:-translate-y-0.5 hover:border-[rgba(120,103,255,0.42)] hover:shadow-[0_14px_38px_rgba(2,6,18,0.6),0_0_24px_rgba(120,103,255,0.14)]',
        className,
      )}
      {...props}
    >
      {accent !== 'none' && (
        <div
          className={cn('pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r', ACCENT_BAR[accent])}
          aria-hidden="true"
        />
      )}

      {(title || icon || badge || action) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h3 className="text-xs font-semibold uppercase tracking-[0.07em] text-[#8D9AB2] truncate">
                {title}
              </h3>
            )}
            {subtitle && <p className="mt-0.5 text-xs text-[#63708A]">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {action}
            {badge}
            {icon && (
              <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.16)] bg-[#101626]/80 text-[#7867FF]">
                {icon}
              </div>
            )}
          </div>
        </div>
      )}

      {value !== undefined && (
        <div className="mt-3 text-2xl font-bold tracking-tight text-[#F4F6FC] tabular-nums">
          {value}
        </div>
      )}

      {children && <div className={cn((title || value !== undefined) && 'mt-3')}>{children}</div>}

      {footer && (
        <div className="mt-4 border-t border-[rgba(148,163,204,0.12)] pt-3 text-xs text-[#8D9AB2]">
          {footer}
        </div>
      )}
    </div>
  );
}
