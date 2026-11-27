import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-sm)] text-sm font-medium transition-all duration-180 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4ADFFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080C15] disabled:pointer-events-none disabled:opacity-45 active:scale-[0.985]',
  {
    variants: {
      variant: {
        primary:
          'bg-gradient-to-b from-[#9688FF] to-[#7D6DF5] text-[#F4F7FC] shadow-[0_8px_24px_rgba(139,124,255,0.28),inset_0_1px_0_rgba(255,255,255,0.22)] hover:from-[#A598FF] hover:to-[#8B7CFF] hover:shadow-[0_10px_28px_rgba(139,124,255,0.38)] border border-white/15',
        cyan:
          'bg-[#4ADFFF]/14 text-[#8CEBFF] border border-[#4ADFFF]/35 hover:bg-[#4ADFFF]/22 hover:border-[#4ADFFF]/60 hover:shadow-[0_0_20px_rgba(74,223,255,0.22)]',
        secondary:
          'bg-[#131E30] text-[#F4F7FC] border border-white/10 hover:bg-[#19263C] hover:border-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
        outline:
          'bg-white/[0.025] text-[#F4F7FC] border border-white/12 hover:bg-white/[0.06] hover:border-[#4ADFFF]/45',
        ghost:
          'bg-transparent text-[#94A3B8] hover:bg-white/[0.05] hover:text-[#F4F7FC]',
        danger:
          'bg-[#FF647C]/15 text-[#FF99A9] border border-[#FF647C]/35 hover:bg-[#FF647C]/24 hover:text-[#FFF0F3] hover:border-[#FF647C]/60',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-9 px-4 text-sm',
        lg: 'h-11 px-5 text-sm font-semibold',
        icon: 'h-9 w-9 p-0',
        'icon-sm': 'h-8 w-8 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
            <span>{children}</span>
          </>
        ) : (
          children
        )}
      </Comp>
    );
  },
);

Button.displayName = 'Button';
