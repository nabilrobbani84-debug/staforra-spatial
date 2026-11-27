import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { NotificationSeverity } from '@staffora/shared';
import { useNotificationStore } from '@/stores/notificationStore';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { getEaseTransition } from '@/lib/motion/presets';
import { cn } from '@/lib/cn';

const SEVERITY_STYLE: Record<
  NotificationSeverity,
  { border: string; iconColor: string; Icon: typeof Info }
> = {
  INFO: { border: 'border-[#25D9E8]/40', iconColor: 'text-[#25D9E8]', Icon: Info },
  SUCCESS: { border: 'border-[#35C98A]/45', iconColor: 'text-[#35C98A]', Icon: CheckCircle2 },
  WARNING: { border: 'border-[#FFB84D]/45', iconColor: 'text-[#FFB84D]', Icon: AlertTriangle },
  CRITICAL: { border: 'border-[#FF5C75]/50', iconColor: 'text-[#FF5C75]', Icon: AlertCircle },
};

export function ToastViewport() {
  const toasts = useNotificationStore((s) => s.toasts);
  const dismissToast = useNotificationStore((s) => s.dismissToast);
  const reducedMotion = useReducedMotionPreference();

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 md:bottom-5 md:right-5"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const { border, iconColor, Icon } = SEVERITY_STYLE[toast.severity];
          return (
            <motion.div
              key={toast.id}
              layout={!reducedMotion}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.96 }}
              animate={reducedMotion ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 16, scale: 0.96 }}
              transition={getEaseTransition(reducedMotion, 0.22)}
              className={cn(
                'glass-overlay pointer-events-auto flex items-start gap-3 rounded-[var(--radius-md)] border p-3.5',
                border,
              )}
            >
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconColor)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#F4F6FC]">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-xs text-[#8D9AB2] leading-relaxed">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded p-1 text-[#63708A] hover:bg-[#1C2740] hover:text-[#F4F6FC] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
