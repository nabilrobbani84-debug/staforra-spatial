import { NavLink, useLocation } from 'react-router';
import { Menu, Search } from 'lucide-react';
import { MOBILE_PRIMARY_NAV } from '@/config/navigation';
import { useAppStore } from '@/stores/appStore';
import { cn } from '@/lib/cn';

export function MobileBottomNav() {
  const location = useLocation();
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setMobileDrawerOpen = useAppStore((s) => s.setMobileDrawerOpen);

  return (
    <nav
      aria-label="Mobile Primary Navigation"
      className="glass-overlay fixed inset-x-0 bottom-0 z-40 flex h-[var(--mobile-nav-height)] items-center justify-around border-x-0 border-b-0 px-1.5 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {MOBILE_PRIMARY_NAV.map((item) => {
        const Icon = item.icon;
        const active = location.pathname === item.path;
        return (
          <NavLink
            key={item.id}
            to={item.path}
            className={cn(
              'flex flex-1 flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] py-1.5 text-[10px] font-medium transition-colors',
              active ? 'text-[#F4F6FC]' : 'text-[#8D9AB2]',
            )}
          >
            <span
              className={cn(
                'flex h-7 w-10 items-center justify-center rounded-full transition-colors',
                active && 'bg-[#7867FF]/22 text-[#A69AFF] shadow-[0_0_16px_rgba(120,103,255,0.28)]',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="truncate">{item.shortLabel}</span>
          </NavLink>
        );
      })}

      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className="flex flex-1 flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] py-1.5 text-[10px] font-medium text-[#8D9AB2] cursor-pointer"
      >
        <span className="flex h-7 w-10 items-center justify-center rounded-full">
          <Search className="h-4 w-4" aria-hidden="true" />
        </span>
        <span>Search</span>
      </button>

      <button
        type="button"
        onClick={() => setMobileDrawerOpen(true)}
        className="flex flex-1 flex-col items-center justify-center gap-1 rounded-[var(--radius-sm)] py-1.5 text-[10px] font-medium text-[#8D9AB2] cursor-pointer"
      >
        <span className="flex h-7 w-10 items-center justify-center rounded-full">
          <Menu className="h-4 w-4" aria-hidden="true" />
        </span>
        <span>Modules</span>
      </button>
    </nav>
  );
}
