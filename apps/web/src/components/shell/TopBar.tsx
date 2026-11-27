import { useLocation } from 'react-router';
import { Menu, Search } from 'lucide-react';
import { Breadcrumb, Button, Tooltip } from '@/components/ui';
import { findNavByPath } from '@/config/navigation';
import { useAppStore } from '@/stores/appStore';
import { NotificationCenter } from './NotificationCenter';
import { UserProfileMenu } from './UserProfileMenu';
import { WorkspaceSelector } from './WorkspaceSelector';

export function TopBar() {
  const location = useLocation();
  const setMobileDrawerOpen = useAppStore((s) => s.setMobileDrawerOpen);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);

  const currentNav = findNavByPath(location.pathname);

  const breadcrumbItems = [
    { label: 'Staffora Spatial', to: '/dashboard' },
    ...(currentNav ? [{ label: currentNav.label }] : [{ label: 'Workspace' }]),
  ];

  return (
    <header className="glass-panel sticky top-0 z-30 flex h-[var(--topbar-height)] w-full items-center justify-between gap-2 border-x-0 border-t-0 px-2.5 sm:px-5">
      <div className="flex flex-1 items-center gap-1.5 sm:gap-2.5 min-w-0 overflow-hidden">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Open navigation menu"
          onClick={() => setMobileDrawerOpen(true)}
          className="lg:hidden shrink-0"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <WorkspaceSelector compact={false} />

        <div className="hidden xl:flex items-center gap-2.5 min-w-0 pl-2 border-l border-[rgba(148,163,204,0.16)]">
          <Breadcrumb items={breadcrumbItems} />
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <Tooltip content="Global Search & Spatial Jump" shortcut="Ctrl+K">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Open global search"
            className="flex h-8 w-8 sm:h-9 sm:w-auto items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.2)] bg-[#101827]/90 px-0 sm:px-3 text-xs text-[#91A0B7] transition-colors cursor-pointer hover:border-[#43D9FF]/55 hover:text-[#F4F7FC]"
          >
            <Search className="h-3.5 w-3.5 text-[#43D9FF]" aria-hidden="true" />
            <span className="hidden md:inline">Search people, projects, 3D nodes…</span>
            <kbd className="font-mono-tech hidden sm:inline rounded border border-[rgba(148,163,204,0.22)] bg-[#162235] px-1.5 py-0.5 text-[10px] text-[#91A0B7]">
              ⌘K
            </kbd>
          </button>
        </Tooltip>

        <NotificationCenter />
        <UserProfileMenu />
      </div>
    </header>
  );
}
