import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Sliders } from 'lucide-react';
import { Badge, Button, DataCard, EmptyState, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useNotificationStore } from '@/stores/notificationStore';

interface NotificationDTO {
  id: string;
  type: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
  title: string;
  message: string;
  actionUrl: string | null;
  read: boolean;
  createdAt: string;
}

const PREF_KEYS = [
  { key: 'staffingRequest', label: 'New Staffing Requests' },
  { key: 'approvalStatus', label: 'Approval & Rejection Updates' },
  { key: 'capacityWarning', label: 'Capacity & Leave Warnings' },
  { key: 'allocationConflict', label: 'Allocation Conflict Alerts' },
  { key: 'projectChange', label: 'Project Timeline Changes' },
  { key: 'employeeChange', label: 'Employee Profile Updates' },
  { key: 'upcomingEndDate', label: 'Upcoming Assignment End Dates' },
] as const;

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pushToast = useNotificationStore((s) => s.pushToast);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const listQuery = useQuery({
    queryKey: ['notifications', 'full', unreadOnly],
    queryFn: () =>
      api.get<{ data: NotificationDTO[]; meta: { unreadCount: number } }>(
        `/api/notifications?limit=60&unreadOnly=${unreadOnly}`,
      ),
  });

  const prefsQuery = useQuery({
    queryKey: ['notifications', 'prefs'],
    queryFn: () => api.get<{ data: Record<string, boolean> }>('/api/notifications/preferences'),
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => api.patch(`/api/notifications/${id}/read`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMut = useMutation({
    mutationFn: () => api.post('/api/notifications/read-all'),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      pushToast({ title: 'All Notifications Marked Read', severity: 'SUCCESS', category: 'SYSTEM', recordInCenter: false });
    },
  });

  const updatePrefMut = useMutation({
    mutationFn: (patch: Record<string, boolean>) => api.patch('/api/notifications/preferences', patch),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications', 'prefs'] }),
  });

  const items = listQuery.data?.data ?? [];
  const prefs = prefsQuery.data?.data ?? {};

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">Notification Center</h1>
            <Badge variant="primary">{listQuery.data?.meta.unreadCount ?? 0} Unread</Badge>
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Real-time Socket.IO event feed &amp; notification subscription preferences.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant={unreadOnly ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setUnreadOnly((u) => !u)}
          >
            {unreadOnly ? 'Showing Unread Only' : 'Show Unread Only'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => markAllMut.mutate()}>
            <CheckCheck className="h-3.5 w-3.5 text-[#31D6A0]" />
            Mark All Read
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-2.5">
          {listQuery.isLoading ? (
            <Skeleton className="h-72 w-full rounded-2xl" />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-6 w-6" />}
              title="No Notifications"
              description="You are completely caught up on all workforce alerts."
            />
          ) : (
            items.map((n) => (
              <div
                key={n.id}
                className={`glass-card rounded-xl p-4 flex items-start justify-between gap-3 ${!n.read ? 'border-[#8B7CFF]/40' : ''}`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        n.severity === 'CRITICAL'
                          ? 'danger'
                          : n.severity === 'WARNING'
                            ? 'warning'
                            : n.severity === 'SUCCESS'
                              ? 'success'
                              : 'cyan'
                      }
                      dot
                    >
                      {n.type.replace(/_/g, ' ')}
                    </Badge>
                    {!n.read && <Badge variant="primary">Unread</Badge>}
                    <span className="font-mono-tech text-[10px] text-[#91A0B7]">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#F4F7FC]">{n.title}</h3>
                  <p className="text-xs text-[#91A0B7]">{n.message}</p>
                </div>

                <div className="flex flex-col gap-1.5 shrink-0">
                  {n.actionUrl && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        if (!n.read) markReadMut.mutate(n.id);
                        navigate(n.actionUrl!);
                      }}
                    >
                      Open
                    </Button>
                  )}
                  {!n.read && (
                    <Button variant="ghost" size="sm" onClick={() => markReadMut.mutate(n.id)}>
                      Mark Read
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <DataCard
          className="xl:col-span-4 h-fit"
          title="Notification Preferences"
          subtitle="Persisted to your enterprise user profile"
          accent="cyan"
          icon={<Sliders className="h-4 w-4 text-[#43D9FF]" />}
        >
          <div className="space-y-2.5">
            {PREF_KEYS.map((pref) => (
              <label
                key={pref.key}
                className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(148,163,204,0.14)] bg-[#101827]/75 px-3 py-2.5 text-xs cursor-pointer"
              >
                <span className="text-[#CBD5E8]">{pref.label}</span>
                <input
                  type="checkbox"
                  checked={prefs[pref.key] !== false}
                  onChange={(e) => updatePrefMut.mutate({ [pref.key]: e.target.checked })}
                  className="h-4 w-4 accent-[#43D9FF]"
                />
              </label>
            ))}
          </div>
        </DataCard>
      </div>
    </PageTransition>
  );
}
