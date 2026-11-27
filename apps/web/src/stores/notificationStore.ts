import { create } from 'zustand';
import type { AppNotificationItem, NotificationSeverity } from '@staffora/shared';

export interface ToastItem {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly severity: NotificationSeverity;
  readonly durationMs: number;
}

interface NotificationStoreState {
  notifications: readonly AppNotificationItem[];
  toasts: readonly ToastItem[];

  pushToast: (input: {
    title: string;
    description?: string;
    severity?: NotificationSeverity;
    durationMs?: number;
    recordInCenter?: boolean;
    category?: AppNotificationItem['category'];
    actionPath?: string;
  }) => string;
  dismissToast: (id: string) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearNotifications: () => void;
}

let seq = 1;
const makeId = (prefix: string) => `${prefix}-${Date.now()}-${seq++}`;

const INITIAL_NOTIFICATIONS: readonly AppNotificationItem[] = [
  {
    id: 'init-spatial-ready',
    title: 'Spatial 3D Foundation Initialized',
    message: 'Instanced rendering, GLSL shaders, GSAP camera rig, and 2D fallback are active.',
    severity: 'INFO',
    category: 'SPATIAL',
    createdAt: new Date().toISOString(),
    read: false,
    actionPath: '/spatial-foundation',
  },
  {
    id: 'init-design-tokens',
    title: 'Design System Tokens Loaded',
    message: 'Obsidian dark spatial palette and glass elevation tiers verified.',
    severity: 'SUCCESS',
    category: 'DESIGN',
    createdAt: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
    read: false,
    actionPath: '/design-system',
  },
];

export const useNotificationStore = create<NotificationStoreState>((set) => ({
  notifications: INITIAL_NOTIFICATIONS,
  toasts: [],

  pushToast: ({
    title,
    description,
    severity = 'INFO',
    durationMs = 4200,
    recordInCenter = true,
    category = 'SYSTEM',
    actionPath,
  }) => {
    const id = makeId('toast');
    const toast: ToastItem = { id, title, description, severity, durationMs };

    set((state) => ({
      toasts: [...state.toasts.slice(-3), toast],
      notifications: recordInCenter
        ? [
            {
              id: makeId('notif'),
              title,
              message: description ?? title,
              severity,
              category,
              createdAt: new Date().toISOString(),
              read: false,
              actionPath,
            },
            ...state.notifications,
          ].slice(0, 30)
        : state.notifications,
    }));

    if (durationMs > 0 && typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      }, durationMs);
    }

    return id;
  },

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  markRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    })),

  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),

  clearNotifications: () => set({ notifications: [] }),
}));
