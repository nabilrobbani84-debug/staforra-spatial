import { useSyncExternalStore } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { QueryClient } from '@tanstack/react-query';
import { IS_STATIC_PREVIEW } from '@/lib/api';
import { useNotificationStore } from '@/stores/notificationStore';

let socket: Socket | null = null;
let onSpatialRefreshCallback: (() => void) | null = null;
let connectedSnapshot = false;
const connectionListeners = new Set<() => void>();

function notifyConnectionListeners() {
  connectionListeners.forEach((listener) => listener());
}

function setConnectedState(next: boolean) {
  if (connectedSnapshot !== next) {
    connectedSnapshot = next;
    notifyConnectionListeners();
  }
}

export function useRealtimeConnected(): boolean {
  return useSyncExternalStore(
    (listener) => {
      connectionListeners.add(listener);
      return () => {
        connectionListeners.delete(listener);
      };
    },
    () => connectedSnapshot,
    () => false,
  );
}

export function registerSpatialRefreshHandler(fn: () => void) {
  onSpatialRefreshCallback = fn;
}

export function connectRealtime(accessToken: string, queryClient: QueryClient) {
  disconnectRealtime();
  if (IS_STATIC_PREVIEW) {
    setConnectedState(false);
    return;
  }

  socket = io('/ws/workforce', {
    path: '/socket.io',
    auth: { token: accessToken },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 6,
    reconnectionDelay: 2000,
  });

  socket.on('connect', () => setConnectedState(true));
  socket.on('disconnect', () => setConnectedState(false));
  socket.on('connect_error', () => setConnectedState(false));

  const invalidateCore = () => {
    void queryClient.invalidateQueries({ queryKey: ['overview'] });
    void queryClient.invalidateQueries({ queryKey: ['employees'] });
    void queryClient.invalidateQueries({ queryKey: ['capacity'] });
    void queryClient.invalidateQueries({ queryKey: ['projects'] });
    void queryClient.invalidateQueries({ queryKey: ['allocations'] });
    void queryClient.invalidateQueries({ queryKey: ['conflicts'] });
    void queryClient.invalidateQueries({ queryKey: ['staffing'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    onSpatialRefreshCallback?.();
  };

  socket.on('employee.updated', invalidateCore);
  socket.on('allocation.created', invalidateCore);
  socket.on('allocation.updated', invalidateCore);
  socket.on('allocation.deleted', invalidateCore);
  socket.on('capacity.updated', invalidateCore);
  socket.on('conflict.detected', () => {
    invalidateCore();
    useNotificationStore.getState().pushToast({
      title: 'Allocation Conflict Detected',
      description: 'Real-time capacity engine flagged a scheduling or overload conflict.',
      severity: 'WARNING',
      category: 'SYSTEM',
      actionPath: '/conflicts',
    });
  });
  socket.on('staffing.requested', () => {
    invalidateCore();
  });
  socket.on('staffing.approved', () => {
    invalidateCore();
  });
  socket.on(
    'notification.created',
    (payload: {
      notification?: {
        title?: string;
        message?: string;
        severity?: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
        actionUrl?: string;
      };
    }) => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (payload?.notification) {
        useNotificationStore.getState().pushToast({
          title: payload.notification.title ?? 'Workforce Update',
          description: payload.notification.message,
          severity: payload.notification.severity ?? 'INFO',
          category: 'SYSTEM',
          actionPath: payload.notification.actionUrl,
          recordInCenter: false,
        });
      }
    },
  );
}

export function disconnectRealtime() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  setConnectedState(false);
}

export function isRealtimeConnected(): boolean {
  return Boolean(socket?.connected);
}
