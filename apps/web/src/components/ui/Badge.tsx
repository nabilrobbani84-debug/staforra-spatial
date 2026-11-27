import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.03em] whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[rgba(148,163,204,0.22)] bg-[#151E30]/90 text-[#CBD5E8]',
        primary: 'border-[#7867FF]/45 bg-[#7867FF]/16 text-[#BFB6FF]',
        cyan: 'border-[#25D9E8]/40 bg-[#25D9E8]/14 text-[#7CF0FA]',
        success: 'border-[#35C98A]/40 bg-[#35C98A]/14 text-[#74E5B4]',
        warning: 'border-[#FFB84D]/45 bg-[#FFB84D]/14 text-[#FFD085]',
        danger: 'border-[#FF5C75]/45 bg-[#FF5C75]/16 text-[#FF93A4]',
        outline: 'border-[rgba(148,163,204,0.28)] bg-transparent text-[#8D9AB2]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant, dot = false, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full shrink-0',
            variant === 'success' && 'bg-[#35C98A]',
            variant === 'warning' && 'bg-[#FFB84D]',
            variant === 'danger' && 'bg-[#FF5C75]',
            variant === 'cyan' && 'bg-[#25D9E8]',
            variant === 'primary' && 'bg-[#7867FF]',
            (!variant || variant === 'default' || variant === 'outline') && 'bg-[#8D9AB2]',
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
