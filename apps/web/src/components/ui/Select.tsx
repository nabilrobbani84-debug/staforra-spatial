import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly description?: string;
}

export interface SelectProps {
  label?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SelectOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

export function Select({
  label,
  value,
  onValueChange,
  options,
  placeholder = 'Select option…',
  className,
  disabled,
  ariaLabel,
}: SelectProps) {
  const id = React.useId();

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#8D9AB2]"
        >
          {label}
        </label>
      )}
      <SelectPrimitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
        <SelectPrimitive.Trigger
          id={id}
          aria-label={ariaLabel ?? label ?? placeholder}
          className={cn(
            'flex h-9 w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[#101626]/90 px-3 text-sm text-[#F4F6FC] border border-[rgba(148,163,204,0.2)] transition-colors cursor-pointer',
            'hover:border-[rgba(148,163,204,0.36)] focus:border-[#7867FF] focus:outline-none focus:ring-2 focus:ring-[#7867FF]/25',
            'disabled:cursor-not-allowed disabled:opacity-45',
          )}
        >
          <SelectPrimitive.Value placeholder={placeholder} />
          <SelectPrimitive.Icon>
            <ChevronDown className="h-4 w-4 text-[#8D9AB2] shrink-0" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            className="glass-overlay z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[var(--radius-md)] p-1.5"
          >
            <SelectPrimitive.Viewport className="space-y-0.5">
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={opt.value}
                  value={opt.value}
                  className="relative flex cursor-pointer select-none items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-xs outline-none transition-colors text-[#D6DFEE] data-[highlighted]:bg-[#1C2740] data-[highlighted]:text-[#F4F6FC] data-[state=checked]:text-[#F4F6FC]"
                >
                  <div className="min-w-0">
                    <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                    {opt.description && (
                      <p className="mt-0.5 text-[11px] text-[#63708A] truncate">{opt.description}</p>
                    )}
                  </div>
                  <SelectPrimitive.ItemIndicator className="text-[#7867FF] shrink-0">
                    <Check className="h-3.5 w-3.5" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </div>
  );
}
