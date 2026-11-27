import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-[0.02em] whitespace-nowrap transition-colors',
  {
    variants: {
      variant: {
        default: 'border-white/10 bg-white/[0.05] text-[#CBD5E8]',
        primary: 'border-[#8B7CFF]/38 bg-[#8B7CFF]/14 text-[#C6BDFF]',
        cyan: 'border-[#4ADFFF]/35 bg-[#4ADFFF]/12 text-[#8CEBFF]',
        success: 'border-[#32D6A1]/35 bg-[#32D6A1]/12 text-[#7CEBC5]',
        warning: 'border-[#FFBF69]/38 bg-[#FFBF69]/12 text-[#FFD9A3]',
        danger: 'border-[#FF647C]/40 bg-[#FF647C]/14 text-[#FFA1B0]',
        outline: 'border-white/14 bg-transparent text-[#94A3B8]',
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
            variant === 'success' && 'bg-[#32D6A1]',
            variant === 'warning' && 'bg-[#FFBF69]',
            variant === 'danger' && 'bg-[#FF647C]',
            variant === 'cyan' && 'bg-[#4ADFFF]',
            variant === 'primary' && 'bg-[#8B7CFF]',
            (!variant || variant === 'default' || variant === 'outline') && 'bg-[#94A3B8]',
          )}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
