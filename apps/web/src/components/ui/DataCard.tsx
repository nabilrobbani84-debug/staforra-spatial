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
  primary: 'from-[#8B7CFF]/85 via-[#8B7CFF]/30 to-transparent',
  cyan: 'from-[#4ADFFF]/85 via-[#4ADFFF]/30 to-transparent',
  success: 'from-[#32D6A1]/85 via-[#32D6A1]/30 to-transparent',
  warning: 'from-[#FFBF69]/85 via-[#FFBF69]/30 to-transparent',
  danger: 'from-[#FF647C]/85 via-[#FF647C]/30 to-transparent',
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
          'cursor-pointer hover:-translate-y-0.5 hover:border-white/20 hover:shadow-[0_16px_42px_rgba(2,6,18,0.62)]',
        className,
      )}
      {...props}
    >
      {accent !== 'none' && (
        <div
          className={cn('pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r', ACCENT_BAR[accent])}
          aria-hidden="true"
        />
      )}

      {(title || icon || badge || action) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#94A3B8] truncate">
                {title}
              </h3>
            )}
            {subtitle && <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {action}
            {badge}
            {icon && (
              <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-white/10 bg-[#0D1422]/85 text-[#4ADFFF]">
                {icon}
              </div>
            )}
          </div>
        </div>
      )}

      {value !== undefined && (
        <div className="mt-3 text-2xl font-bold tracking-tight text-[#F4F7FC] tabular-nums">
          {value}
        </div>
      )}

      {children && <div className={cn((title || value !== undefined) && 'mt-3')}>{children}</div>}

      {footer && (
        <div className="mt-4 border-t border-white/[0.08] pt-3 text-xs text-[#94A3B8]">
          {footer}
        </div>
      )}
    </div>
  );
}
