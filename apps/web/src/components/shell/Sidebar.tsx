import { Link, NavLink, useLocation } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Badge, Button, Tooltip } from '@/components/ui';
import { NAV_ITEMS, SHELL_BRAND, type NavSection } from '@/config/navigation';
import { getEaseTransition } from '@/lib/motion/presets';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useAppStore } from '@/stores/appStore';
import { useAuthStore } from '@/stores/authStore';
import { IS_STATIC_PREVIEW } from '@/lib/api';
import { cn } from '@/lib/cn';

const SECTION_LABELS: readonly { key: NavSection; title: string }[] = [
  { key: 'COMMAND', title: 'Command Center' },
  { key: 'WORKFORCE', title: 'Workforce & Skills' },
  { key: 'DELIVERY', title: 'Delivery & Governance' },
  { key: 'INTELLIGENCE', title: 'Intelligence & Ops' },
  { key: 'LABS', title: 'Spatial Labs' },
];

function SidebarContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const BrandIcon = SHELL_BRAND.icon;

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.requiredPermission || hasPermission(item.requiredPermission),
  );

  const renderGroup = (title: string, items: typeof NAV_ITEMS) => {
    if (items.length === 0) return null;
    return (
      <div key={title} className="space-y-0.5">
        {!collapsed && (
          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.11em] text-[#64748B]">
            {title}
          </p>
        )}
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            location.pathname === item.path || location.pathname.startsWith(`${item.path}/`);

          const linkEl = (
            <NavLink
              key={item.id}
              to={item.path}
              aria-label={item.label}
              onClick={onNavigate}
              className={cn(
                'group relative flex items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2 text-xs font-medium transition-all duration-150',
                collapsed && 'justify-center px-2',
                isActive
                  ? 'bg-[#8B7CFF]/18 text-[#F4F7FC] border border-[#8B7CFF]/40 shadow-[0_0_20px_rgba(139,124,255,0.16)]'
                  : 'border border-transparent text-[#91A0B7] hover:bg-[#162235]/90 hover:text-[#F4F7FC]',
              )}
            >
              {isActive && (
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#43D9FF] shadow-[0_0_12px_#43D9FF]"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors',
                  isActive ? 'text-[#43D9FF]' : 'text-[#64748B] group-hover:text-[#43D9FF]',
                )}
                aria-hidden="true"
              />
              {!collapsed && (
                <>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge && (
                    <span className="font-mono-tech rounded bg-[#43D9FF]/14 px-1.5 py-0.5 text-[10px] text-[#43D9FF]">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );

          return collapsed ? (
            <Tooltip key={item.id} content={item.label} side="right">
              {linkEl}
            </Tooltip>
          ) : (
            linkEl
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col">
      {/* Brand Header */}
      <Link
        to="/"
        className={cn(
          'flex h-[var(--topbar-height)] items-center border-b border-[rgba(148,163,204,0.14)] px-3.5 hover:bg-[#162235]/40 transition-colors',
          collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-gradient-to-br from-[#8B7CFF] to-[#43D9FF] text-[#080D18] shadow-[0_0_22px_rgba(67,217,255,0.35)]">
            <BrandIcon className="h-5 w-5 stroke-[2.2]" aria-hidden="true" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-[0.06em] text-[#F4F7FC]">
                  {SHELL_BRAND.name}
                </span>
                <span className="font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[#43D9FF]">
                  {SHELL_BRAND.subName}
                </span>
              </div>
              <p className="font-mono-tech truncate text-[10px] text-[#64748B]">
                {SHELL_BRAND.version}
              </p>
            </div>
          )}
        </div>
      </Link>

      {/* Navigation Groups */}
      <nav aria-label="Primary Sidebar Navigation" className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-3">
        {SECTION_LABELS.map((sec) =>
          renderGroup(
            sec.title,
            visibleItems.filter((i) => i.section === sec.key),
          ),
        )}
      </nav>

      {/* Footer Live Status Card */}
      {!collapsed && (
        <div className="border-t border-[rgba(148,163,204,0.12)] p-3">
          <div className="rounded-[var(--radius-md)] border border-[rgba(148,163,204,0.14)] bg-[#101827]/90 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#F4F7FC]">
                {IS_STATIC_PREVIEW ? 'Firebase Preview' : 'Live PostgreSQL'}
              </span>
              <Badge variant={IS_STATIC_PREVIEW ? 'cyan' : 'success'} dot>
                {IS_STATIC_PREVIEW ? 'Sandbox' : 'Connected'}
              </Badge>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#91A0B7]">
              {IS_STATIC_PREVIEW
                ? 'Interactive Firebase Hosting preview (client sandbox dataset).'
                : 'Real-time Socket.IO & transactional capacity engine active.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const mobileDrawerOpen = useAppStore((s) => s.mobileDrawerOpen);
  const setMobileDrawerOpen = useAppStore((s) => s.setMobileDrawerOpen);
  const reducedMotion = useReducedMotionPreference();

  return (
    <>
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 72 : 260 }}
        transition={getEaseTransition(reducedMotion, 0.24)}
        className="glass-panel relative z-20 hidden lg:flex h-screen sticky top-0 shrink-0 flex-col border-y-0 border-l-0"
      >
        <SidebarContent collapsed={collapsed} />

        <Tooltip content={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3 top-[68px] z-30 flex h-6 w-6 items-center justify-center rounded-full border border-[rgba(148,163,204,0.28)] bg-[#162235] text-[#91A0B7] shadow-md transition-colors cursor-pointer hover:border-[#43D9FF] hover:text-[#F4F7FC]"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </Tooltip>
      </motion.aside>

      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={getEaseTransition(reducedMotion, 0.2)}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-[#050811]/75 backdrop-blur-sm"
            />
            <motion.aside
              initial={reducedMotion ? { opacity: 0 } : { x: -280 }}
              animate={reducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { x: -280 }}
              transition={getEaseTransition(reducedMotion, 0.24)}
              className="glass-overlay fixed inset-y-0 left-0 z-50 w-[272px] max-w-[85vw] flex flex-col border-y-0 border-l-0"
            >
              <div className="absolute right-2.5 top-3 z-10">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close navigation drawer"
                  onClick={() => setMobileDrawerOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <SidebarContent collapsed={false} onNavigate={() => setMobileDrawerOpen(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
