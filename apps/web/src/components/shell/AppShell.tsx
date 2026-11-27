import { Outlet, useLocation } from 'react-router';
import { AnimatePresence } from 'motion/react';
import { Breadcrumb, ToastViewport } from '@/components/ui';
import { findNavByPath } from '@/config/navigation';
import { useSyncDocumentAccessibility } from '@/lib/motion/useReducedMotionPreference';
import { GlobalSearchPalette } from './GlobalSearchPalette';
import { MobileBottomNav } from './MobileBottomNav';
import { PreferencesAndShortcutsModals } from './PreferencesAndShortcutsModals';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function AppShell() {
  useSyncDocumentAccessibility();
  const location = useLocation();
  const currentNav = findNavByPath(location.pathname);

  return (
    <div className="flex min-h-screen w-full bg-[#080D18] text-[#F4F7FC] spatial-grid-backdrop">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />

        <div className="flex xl:hidden items-center border-b border-[rgba(148,163,204,0.1)] bg-[#0A101E]/75 px-4 py-2">
          <Breadcrumb
            items={[
              { label: 'Staffora', to: '/dashboard' },
              { label: currentNav?.label ?? 'Workspace' },
            ]}
          />
        </div>

        <main className="relative flex-1 px-3.5 py-4 pb-24 sm:px-5 sm:py-5 md:pb-6 lg:px-6">
          <AnimatePresence mode="wait">
            <div key={location.pathname} className="w-full">
              <Outlet />
            </div>
          </AnimatePresence>
        </main>
      </div>

      <MobileBottomNav />
      <GlobalSearchPalette />
      <PreferencesAndShortcutsModals />
      <ToastViewport />
    </div>
  );
}
