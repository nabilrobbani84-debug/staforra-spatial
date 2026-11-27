import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-sm)] text-sm font-medium transition-all duration-150 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7867FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080B14] disabled:pointer-events-none disabled:opacity-45 active:scale-[0.985]',
  {
    variants: {
      variant: {
        primary:
          'bg-[#7867FF] text-[#F4F6FC] shadow-[0_0_22px_rgba(120,103,255,0.32)] hover:bg-[#8B7DFF] hover:shadow-[0_0_28px_rgba(120,103,255,0.46)] border border-[#9E92FF]/35',
        cyan:
          'bg-[#25D9E8]/15 text-[#7CF0FA] border border-[#25D9E8]/40 hover:bg-[#25D9E8]/24 hover:border-[#25D9E8]/65 hover:shadow-[0_0_20px_rgba(37,217,232,0.25)]',
        secondary:
          'bg-[#151E30] text-[#F4F6FC] border border-[rgba(148,163,204,0.2)] hover:bg-[#1C2740] hover:border-[rgba(148,163,204,0.35)]',
        outline:
          'bg-transparent text-[#F4F6FC] border border-[rgba(148,163,204,0.24)] hover:bg-[#151E30]/75 hover:border-[#7867FF]/55',
        ghost:
          'bg-transparent text-[#8D9AB2] hover:bg-[#151E30]/70 hover:text-[#F4F6FC]',
        danger:
          'bg-[#FF5C75]/16 text-[#FF8C9E] border border-[#FF5C75]/40 hover:bg-[#FF5C75]/26 hover:text-[#FFF0F3] hover:border-[#FF5C75]/65',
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
