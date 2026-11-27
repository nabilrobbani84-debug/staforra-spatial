import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { createModalVariants, getEaseTransition } from '@/lib/motion/presets';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  footer?: React.ReactNode;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  size = 'md',
  footer,
  children,
}: ModalProps) {
  const reducedMotion = useReducedMotionPreference();
  const variants = createModalVariants(reducedMotion);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={getEaseTransition(reducedMotion, 0.2)}
                className="fixed inset-0 z-50 bg-[#050811]/75 backdrop-blur-sm"
              />
            </DialogPrimitive.Overlay>

            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <DialogPrimitive.Content asChild forceMount>
                <motion.div
                  variants={variants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className={cn(
                    'glass-overlay relative w-full max-h-[88vh] flex flex-col overflow-hidden rounded-[var(--radius-xl)]',
                    SIZE_CLASSES[size],
                  )}
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#7867FF]/75 to-transparent"
                    aria-hidden="true"
                  />

                  <div className="flex items-start justify-between gap-4 border-b border-[rgba(148,163,204,0.14)] px-5 py-4">
                    <div className="min-w-0">
                      <DialogPrimitive.Title className="text-base font-semibold tracking-tight text-[#F4F6FC]">
                        {title}
                      </DialogPrimitive.Title>
                      {description && (
                        <DialogPrimitive.Description className="mt-1 text-xs text-[#8D9AB2]">
                          {description}
                        </DialogPrimitive.Description>
                      )}
                    </div>
                    <DialogPrimitive.Close
                      aria-label="Close modal"
                      className="rounded-[var(--radius-sm)] p-1.5 text-[#8D9AB2] transition-colors hover:bg-[#1C2740] hover:text-[#F4F6FC]"
                    >
                      <X className="h-4 w-4" />
                    </DialogPrimitive.Close>
                  </div>

                  <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

                  {footer && (
                    <div className="flex items-center justify-end gap-2.5 border-t border-[rgba(148,163,204,0.14)] bg-[#0C1120]/70 px-5 py-3.5">
                      {footer}
                    </div>
                  )}
                </motion.div>
              </DialogPrimitive.Content>
            </div>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}
