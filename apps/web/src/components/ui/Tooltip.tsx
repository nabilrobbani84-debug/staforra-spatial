import * as React from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '@/lib/cn';

export const TooltipProvider = TooltipPrimitive.Provider;

export interface TooltipProps {
  content: React.ReactNode;
  shortcut?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  children: React.ReactNode;
  disabled?: boolean;
}

export function Tooltip({ content, shortcut, side = 'top', children, disabled }: TooltipProps) {
  if (disabled) return <>{children}</>;

  return (
    <TooltipPrimitive.Root delayDuration={200}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={8}
          className={cn(
            'glass-overlay z-50 flex items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-medium text-[#F4F6FC]',
          )}
        >
          <span>{content}</span>
          {shortcut && (
            <kbd className="font-mono-tech rounded border border-[rgba(148,163,204,0.24)] bg-[#151E30] px-1.5 py-0.5 text-[10px] text-[#8D9AB2]">
              {shortcut}
            </kbd>
          )}
          <TooltipPrimitive.Arrow className="fill-[#151E30]" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
