import { useNavigate } from 'react-router';
import { Contrast, Keyboard, LogOut, Settings, ShieldCheck, Sliders, Sparkles } from 'lucide-react';
import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useAppStore } from '@/stores/appStore';
import { useAuthStore } from '@/stores/authStore';
import { useNotificationStore } from '@/stores/notificationStore';

export function UserProfileMenu() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const setPreferencesModalOpen = useAppStore((s) => s.setPreferencesModalOpen);
  const setShortcutsModalOpen = useAppStore((s) => s.setShortcutsModalOpen);
  const setReducedMotionSetting = useAppStore((s) => s.setReducedMotionSetting);
  const toggleHighContrast = useAppStore((s) => s.toggleHighContrast);
  const highContrast = useAppStore((s) => s.highContrast);
  const reducedMotion = useReducedMotionPreference();
  const pushToast = useNotificationStore((s) => s.pushToast);

  const initials = (user?.fullName ?? 'Staffora User')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const primaryRole = user?.roles[0] ?? 'EMPLOYEE';

  const handleLogout = async () => {
    await logout();
    pushToast({
      title: 'Signed Out',
      description: 'Your session and refresh token have been revoked.',
      severity: 'INFO',
      category: 'SYSTEM',
      recordInCenter: false,
    });
    navigate('/login', { replace: true });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open profile and shell preferences menu"
          className="flex items-center gap-2 rounded-full border border-[rgba(148,163,204,0.2)] bg-[#101827]/90 p-1 pr-2.5 transition-colors cursor-pointer hover:border-[#43D9FF]/55 hover:bg-[#162235] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B7CFF]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] text-xs font-bold text-[#080D18] shadow-[0_0_14px_rgba(67,217,255,0.4)]">
            {initials}
          </span>
          <span className="hidden xl:flex flex-col text-left leading-tight">
            <span className="text-xs font-semibold text-[#F4F7FC]">
              {user?.fullName ?? 'Enterprise User'}
            </span>
            <span className="font-mono-tech text-[10px] text-[#43D9FF]">
              {primaryRole.replace('_', ' ')}
            </span>
          </span>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-68">
        <div className="px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#F4F7FC] truncate">
              {user?.fullName ?? 'Authenticated User'}
            </p>
            <Badge variant="cyan">{primaryRole.replace('_', ' ')}</Badge>
          </div>
          <p className="mt-0.5 font-mono-tech text-[11px] text-[#91A0B7] truncate">
            {user?.email ?? ''}
          </p>
        </div>

        <DropdownMenuSeparator />
        <DropdownMenuLabel>Workspace & Accessibility</DropdownMenuLabel>

        <DropdownMenuItem onSelect={() => navigate('/settings')}>
          <Settings className="h-3.5 w-3.5 text-[#43D9FF]" />
          <span>Settings & RBAC Control</span>
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={() => setPreferencesModalOpen(true)}>
          <Sliders className="h-3.5 w-3.5 text-[#8B7CFF]" />
          <span>Spatial & Display Preferences</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          onSelect={() => {
            const next = reducedMotion ? 'off' : 'on';
            setReducedMotionSetting(next);
            pushToast({
              title: next === 'on' ? 'Reduced Motion Enabled' : 'Full Motion Restored',
              severity: 'INFO',
              category: 'SYSTEM',
              recordInCenter: false,
            });
          }}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#43D9FF]" />
          <span className="flex-1">Reduced Motion</span>
          <span className="font-mono-tech text-[10px] text-[#91A0B7]">
            {reducedMotion ? 'ON' : 'OFF'}
          </span>
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={toggleHighContrast}>
          <Contrast className="h-3.5 w-3.5 text-[#31D6A0]" />
          <span className="flex-1">High Contrast Borders</span>
          <span className="font-mono-tech text-[10px] text-[#91A0B7]">
            {highContrast ? 'ON' : 'OFF'}
          </span>
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={() => setShortcutsModalOpen(true)}>
          <Keyboard className="h-3.5 w-3.5 text-[#91A0B7]" />
          <span className="flex-1">Keyboard Shortcuts</span>
          <kbd className="font-mono-tech text-[10px] text-[#64748B]">?</kbd>
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={() => navigate('/notifications')}>
          <ShieldCheck className="h-3.5 w-3.5 text-[#FFBE5C]" />
          <span>Notifications & Alerts</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onSelect={() => void handleLogout()}
          className="text-[#FF647C] focus:text-[#FF647C]"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
