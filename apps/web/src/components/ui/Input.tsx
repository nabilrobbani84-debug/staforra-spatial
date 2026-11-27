import * as React from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
  clearable?: boolean;
  onClear?: () => void;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = 'text',
      label,
      hint,
      error,
      leadingIcon,
      clearable,
      onClear,
      id,
      value,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const [showPassword, setShowPassword] = React.useState(false);
    const isPassword = type === 'password';
    const resolvedType = isPassword && showPassword ? 'text' : type;
    const hasValue = typeof value === 'string' ? value.length > 0 : Boolean(value);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#8D9AB2]"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leadingIcon && (
            <span className="pointer-events-none absolute left-3 text-[#63708A]" aria-hidden="true">
              {leadingIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            value={value}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
            className={cn(
              'h-9 w-full rounded-[var(--radius-sm)] bg-[#101626]/90 px-3 text-sm text-[#F4F6FC] placeholder:text-[#63708A] border border-[rgba(148,163,204,0.2)] transition-colors duration-150',
              'hover:border-[rgba(148,163,204,0.34)] focus:border-[#7867FF] focus:outline-none focus:ring-2 focus:ring-[#7867FF]/25',
              'disabled:cursor-not-allowed disabled:opacity-50',
              leadingIcon && 'pl-9',
              (isPassword || (clearable && hasValue)) && 'pr-9',
              error && 'border-[#FF5C75]/70 focus:border-[#FF5C75] focus:ring-[#FF5C75]/25',
              className,
            )}
            {...props}
          />
          {clearable && hasValue && !isPassword && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear input"
              className="absolute right-2.5 rounded p-0.5 text-[#8D9AB2] hover:bg-[#1C2740] hover:text-[#F4F6FC]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2.5 rounded p-0.5 text-[#8D9AB2] hover:bg-[#1C2740] hover:text-[#F4F6FC]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          )}
        </div>
        {error ? (
          <p id={`${inputId}-error`} className="text-xs text-[#FF8C9E]">
            {error}
          </p>
        ) : hint ? (
          <p id={`${inputId}-hint`} className="text-xs text-[#63708A]">
            {hint}
          </p>
        ) : null}
      </div>
    );
  },
);

Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, hint, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-semibold uppercase tracking-[0.06em] text-[#8D9AB2]"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          aria-invalid={error ? 'true' : undefined}
          className={cn(
            'min-h-[88px] w-full rounded-[var(--radius-sm)] bg-[#101626]/90 px-3 py-2 text-sm text-[#F4F6FC] placeholder:text-[#63708A] border border-[rgba(148,163,204,0.2)] transition-colors duration-150',
            'hover:border-[rgba(148,163,204,0.34)] focus:border-[#7867FF] focus:outline-none focus:ring-2 focus:ring-[#7867FF]/25',
            error && 'border-[#FF5C75]/70 focus:border-[#FF5C75] focus:ring-[#FF5C75]/25',
            className,
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[#FF8C9E]">{error}</p>
        ) : hint ? (
          <p className="text-xs text-[#63708A]">{hint}</p>
        ) : null}
      </div>
    );
  },
);

Textarea.displayName = 'Textarea';
