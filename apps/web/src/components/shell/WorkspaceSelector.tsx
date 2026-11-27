import { Check, ChevronsUpDown, Globe } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui';
import { getActiveWorkspace, useAppStore, WORKSPACE_ENVIRONMENTS } from '@/stores/appStore';
import { useNotificationStore } from '@/stores/notificationStore';
import { cn } from '@/lib/cn';

export function WorkspaceSelector({ compact = false }: { compact?: boolean }) {
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useAppStore((s) => s.setActiveWorkspaceId);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const active = getActiveWorkspace(activeWorkspaceId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Select active workspace"
          className={cn(
            'flex min-w-0 items-center gap-2 rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.18)] bg-[#101626]/85 px-2 sm:px-2.5 py-1.5 text-left transition-colors cursor-pointer',
            'hover:border-[rgba(120,103,255,0.45)] hover:bg-[#151E30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7867FF]',
            compact ? 'max-w-[132px]' : 'max-w-[144px] sm:max-w-[210px]',
          )}
        >
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{
              backgroundColor: active.accentColor,
              boxShadow: `0 0 10px ${active.accentColor}`,
            }}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#F4F6FC] leading-tight">
              {active.name}
            </p>
            {!compact && (
              <p className="font-mono-tech hidden sm:block truncate text-[10px] text-[#63708A] leading-tight">
                {active.environment} • {active.region}
              </p>
            )}
          </div>
          <ChevronsUpDown className="h-3.5 w-3.5 text-[#8D9AB2] shrink-0" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-1.5">
          <Globe className="h-3.5 w-3.5 text-[#7867FF]" />
          Spatial Workspaces
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {WORKSPACE_ENVIRONMENTS.map((ws) => {
          const isSelected = ws.id === active.id;
          return (
            <DropdownMenuItem
              key={ws.id}
              onSelect={() => {
                if (ws.id === active.id) return;
                setActiveWorkspaceId(ws.id);
                pushToast({
                  title: `Switched to ${ws.name}`,
                  description: `Active environment set to ${ws.environment} (${ws.region}).`,
                  severity: 'INFO',
                  category: 'WORKSPACE',
                });
              }}
              className="flex items-center justify-between py-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: ws.accentColor }}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#F4F6FC]">{ws.name}</p>
                  <p className="font-mono-tech text-[10px] text-[#63708A]">
                    {ws.environment} • {ws.region}
                  </p>
                </div>
              </div>
              {isSelected && <Check className="h-4 w-4 text-[#7867FF] shrink-0" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
