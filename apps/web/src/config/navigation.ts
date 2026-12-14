import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  Box,
  CheckSquare,
  FolderKanban,
  Gauge,
  Globe,
  Layers,
  LayoutDashboard,
  Palette,
  Settings,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import type { PermissionCode } from '@staffora/shared';

export type NavSection = 'COMMAND' | 'WORKFORCE' | 'DELIVERY' | 'INTELLIGENCE' | 'LABS';

export interface NavItemConfig {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly path: string;
  readonly icon: LucideIcon;
  readonly section: NavSection;
  readonly badge?: string;
  readonly description: string;
  readonly requiredPermission?: PermissionCode;
  readonly targetPhase?: string;
  readonly plannedEntities?: readonly string[];
}

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Executive Overview',
    shortLabel: 'Overview',
    path: '/dashboard',
    icon: LayoutDashboard,
    section: 'COMMAND',
    description: 'Live executive KPIs, department health, utilization trends, and workforce alerts.',
    requiredPermission: 'dashboard:read',
  },
  {
    id: 'workforce-universe',
    label: '3D Workforce Explorer',
    shortLabel: '3D Twin',
    path: '/universe',
    icon: Globe,
    section: 'COMMAND',
    badge: '3D',
    description: 'Interactive 3D organizational digital twin with departments, skills & live workload.',
    requiredPermission: 'spatial:read',
  },
  {
    id: 'employees',
    label: 'Employee Directory',
    shortLabel: 'People',
    path: '/employees',
    icon: Users,
    section: 'WORKFORCE',
    description: 'Full employee lifecycle CRUD, 360° profiles, schedules, and assignment history.',
    requiredPermission: 'employees:read',
  },
  {
    id: 'skills',
    label: 'Skill Intelligence',
    shortLabel: 'Skills',
    path: '/skills',
    icon: Target,
    section: 'WORKFORCE',
    description: 'Interactive proficiency heatmap (L1–L5), skill gap analysis, and manager verification.',
    requiredPermission: 'skills:read',
  },
  {
    id: 'capacity',
    label: 'Workload & Capacity',
    shortLabel: 'Capacity',
    path: '/capacity',
    icon: Gauge,
    section: 'WORKFORCE',
    description: 'Real-time weekly & monthly capacity timeline factoring schedules, leaves & holidays.',
    requiredPermission: 'capacity:read',
  },
  {
    id: 'projects',
    label: 'Projects & Allocation',
    shortLabel: 'Projects',
    path: '/projects',
    icon: FolderKanban,
    section: 'DELIVERY',
    description: 'Project portfolio, skill requirements, candidate matching, and validated assignment.',
    requiredPermission: 'projects:read',
  },
  {
    id: 'conflicts',
    label: 'Conflict Detection',
    shortLabel: 'Conflicts',
    path: '/conflicts',
    icon: AlertTriangle,
    section: 'DELIVERY',
    description: 'Backend conflict engine for double bookings, overallocations, leave clashes & skill gaps.',
    requiredPermission: 'conflicts:read',
  },
  {
    id: 'staffing',
    label: 'Staffing Approvals',
    shortLabel: 'Staffing',
    path: '/staffing',
    icon: CheckSquare,
    section: 'DELIVERY',
    description: 'Staffing request governance workflow, transactional approvals & full audit history.',
    requiredPermission: 'staffing:read',
  },
  {
    id: 'ai-assistant',
    label: 'AI Workforce Assistant',
    shortLabel: 'AI Intel',
    path: '/ai-assistant',
    icon: Bot,
    section: 'INTELLIGENCE',
    badge: 'AI',
    description: 'Natural-language workforce intelligence grounded strictly on live PostgreSQL data.',
    requiredPermission: 'ai:query',
  },
  {
    id: 'analytics',
    label: 'Analytics & Reports',
    shortLabel: 'Reports',
    path: '/analytics',
    icon: BarChart3,
    section: 'INTELLIGENCE',
    description: '8 enterprise workforce reports with interactive charts, CSV & PDF export.',
    requiredPermission: 'analytics:read',
  },
  {
    id: 'notifications',
    label: 'Notification Center',
    shortLabel: 'Alerts',
    path: '/notifications',
    icon: Bell,
    section: 'INTELLIGENCE',
    description: 'Real-time alerts for approvals, conflicts, capacity warnings & delivery preferences.',
  },
  {
    id: 'settings',
    label: 'Settings & RBAC',
    shortLabel: 'Settings',
    path: '/settings',
    icon: Settings,
    section: 'INTELLIGENCE',
    description: 'Organization thresholds, 6-role RBAC permission matrix, users, and audit logs.',
    requiredPermission: 'settings:read',
  },
  {
    id: 'spatial-foundation',
    label: '3D Engine Lab',
    shortLabel: '3D Lab',
    path: '/spatial-foundation',
    icon: Box,
    section: 'LABS',
    description: 'Reusable R3F canvas calibration, GLSL shaders, GSAP camera rig & stress sandbox.',
  },
  {
    id: 'design-system',
    label: 'Design System',
    shortLabel: 'Design',
    path: '/design-system',
    icon: Palette,
    section: 'LABS',
    description: 'Enterprise obsidian design tokens, glass elevation tiers, and UI components.',
  },
  {
    id: 'motion-system',
    label: 'Motion & GSAP Lab',
    shortLabel: 'Motion',
    path: '/motion',
    icon: Sparkles,
    section: 'LABS',
    description: 'Enterprise transitions, ScrollTrigger reveals, and reduced motion accessibility.',
  },
];

export const MOBILE_PRIMARY_NAV = [NAV_ITEMS[0]!, NAV_ITEMS[1]!, NAV_ITEMS[5]!] as const;

export function findNavByPath(pathname: string): NavItemConfig | undefined {
  return (
    NAV_ITEMS.find((item) => item.path === pathname) ??
    NAV_ITEMS.find((item) => pathname.startsWith(`${item.path}/`))
  );
}

export const SHELL_BRAND = {
  name: 'STAFORRA',
  subName: 'SPATIAL',
  version: 'v2.0 • 3D Digital Twin',
  icon: Layers,
} as const;
