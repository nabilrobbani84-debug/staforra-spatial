import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { motion } from 'motion/react';
import { cn } from '@/lib/cn';
import { getSpringTransition } from '@/lib/motion/presets';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';

export interface TabOption {
  readonly value: string;
  readonly label: string;
  readonly icon?: React.ReactNode;
  readonly badge?: string | number;
}

export interface SpatialTabsProps {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly TabOption[];
  layoutId?: string;
  className?: string;
  children?: React.ReactNode;
}

export function SpatialTabs({
  value,
  onValueChange,
  options,
  layoutId = 'spatial-tabs-pill',
  className,
  children,
}: SpatialTabsProps) {
  const reducedMotion = useReducedMotionPreference();

  return (
    <TabsPrimitive.Root value={value} onValueChange={onValueChange} className={cn('w-full', className)}>
      <TabsPrimitive.List className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-[var(--radius-md)] border border-[rgba(148,163,204,0.16)] bg-[#101626]/90 p-1">
        {options.map((tab) => {
          const active = tab.value === value;
          return (
            <TabsPrimitive.Trigger
              key={tab.value}
              value={tab.value}
              className={cn(
                'relative inline-flex items-center gap-2 whitespace-nowrap rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer outline-none',
                active ? 'text-[#F4F6FC]' : 'text-[#8D9AB2] hover:text-[#F4F6FC]',
              )}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
                  transition={getSpringTransition(reducedMotion)}
                  className="absolute inset-0 rounded-[var(--radius-sm)] border border-[#7867FF]/45 bg-[#7867FF]/22 shadow-[0_0_16px_rgba(120,103,255,0.2)]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="font-mono-tech rounded-full bg-[#080B14]/70 px-1.5 py-0.2 text-[10px] text-[#25D9E8]">
                    {tab.badge}
                  </span>
                )}
              </span>
            </TabsPrimitive.Trigger>
          );
        })}
      </TabsPrimitive.List>
      {children}
    </TabsPrimitive.Root>
  );
}

export const SpatialTabPanel = TabsPrimitive.Content;
