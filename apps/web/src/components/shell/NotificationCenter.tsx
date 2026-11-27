import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
} from '@/components/ui';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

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

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function NotificationCenter() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const notifQuery = useQuery({
    queryKey: ['notifications', 'topbar'],
    queryFn: () =>
      api.get<{ data: NotificationDTO[]; meta: { unreadCount: number } }>(
        '/api/notifications?limit=15',
      ),
    refetchInterval: 30_000,
  });

  const markReadMut = useMutation({
    mutationFn: (id: string) => api.patch(`/api/notifications/${id}/read`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMut = useMutation({
    mutationFn: () => api.post('/api/notifications/read-all'),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const notifications = notifQuery.data?.data ?? [];
  const unreadCount = notifQuery.data?.meta?.unreadCount ?? 0;

  return (
    <DropdownMenu>
      <Tooltip content="Notification Center">
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Notifications (${unreadCount} unread)`}
            className="relative"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="font-mono-tech absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#8B7CFF] px-1 text-[10px] font-bold text-white shadow-[0_0_12px_rgba(139,124,255,0.65)]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>

      <DropdownMenuContent align="end" className="w-[340px] max-w-[calc(100vw-2rem)] p-0">
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <DropdownMenuLabel className="p-0 flex items-center gap-2 text-[#F4F7FC]">
            <span>Notifications</span>
            {unreadCount > 0 && <Badge variant="primary">{unreadCount} new</Badge>}
          </DropdownMenuLabel>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMut.mutate()}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[#91A0B7] hover:bg-[#162235] hover:text-[#F4F7FC] cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Read all
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              aria-label="Open full notification center"
              className="rounded p-1 text-[#91A0B7] hover:bg-[#162235] hover:text-[#43D9FF] cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <DropdownMenuSeparator className="my-0" />

        <div className="max-h-80 overflow-y-auto divide-y divide-[rgba(148,163,204,0.1)]">
          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#64748B]">
              All caught up! Real-time workforce alerts appear here.
            </div>
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!item.read) markReadMut.mutate(item.id);
                  if (item.actionUrl) navigate(item.actionUrl);
                }}
                className={cn(
                  'flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors cursor-pointer hover:bg-[#162235]/90',
                  !item.read && 'bg-[#8B7CFF]/[0.07]',
                )}
              >
                <span
                  className={cn(
                    'mt-1.5 h-2 w-2 rounded-full shrink-0',
                    item.severity === 'CRITICAL' && 'bg-[#FF647C]',
                    item.severity === 'WARNING' && 'bg-[#FFBE5C]',
                    item.severity === 'SUCCESS' && 'bg-[#31D6A0]',
                    item.severity === 'INFO' && 'bg-[#43D9FF]',
                  )}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[#F4F7FC]">{item.title}</p>
                    <span className="font-mono-tech text-[10px] text-[#64748B] shrink-0">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#91A0B7]">{item.message}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
