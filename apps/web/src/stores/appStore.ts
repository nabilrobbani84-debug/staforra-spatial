import { create } from 'zustand';
import type { WorkspaceDescriptor } from '@staffora/shared';

export const WORKSPACE_ENVIRONMENTS: readonly WorkspaceDescriptor[] = [
  {
    id: 'ws-global-foundation',
    name: 'Global Spatial Core',
    slug: 'global-core',
    region: 'US-EAST / EU-WEST',
    environment: 'SANDBOX',
    accentColor: '#7867FF',
  },
  {
    id: 'ws-emea-ops',
    name: 'EMEA Workforce Lab',
    slug: 'emea-lab',
    region: 'EU-CENTRAL',
    environment: 'STAGING',
    accentColor: '#25D9E8',
  },
  {
    id: 'ws-apac-hub',
    name: 'APAC Spatial Ops',
    slug: 'apac-ops',
    region: 'AP-SOUTHEAST',
    environment: 'ENTERPRISE',
    accentColor: '#35C98A',
  },
] as const;

export type ReducedMotionSetting = 'system' | 'on' | 'off';

interface AppShellState {
  sidebarCollapsed: boolean;
  mobileDrawerOpen: boolean;
  commandPaletteOpen: boolean;
  preferencesModalOpen: boolean;
  shortcutsModalOpen: boolean;
  activeWorkspaceId: string;
  reducedMotionSetting: ReducedMotionSetting;
  highContrast: boolean;

  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setPreferencesModalOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setActiveWorkspaceId: (id: string) => void;
  setReducedMotionSetting: (setting: ReducedMotionSetting) => void;
  toggleHighContrast: () => void;
}

export const useAppStore = create<AppShellState>((set) => ({
  sidebarCollapsed: false,
  mobileDrawerOpen: false,
  commandPaletteOpen: false,
  preferencesModalOpen: false,
  shortcutsModalOpen: false,
  activeWorkspaceId: WORKSPACE_ENVIRONMENTS[0]!.id,
  reducedMotionSetting: 'system',
  highContrast: false,

  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileDrawerOpen: (open) => set({ mobileDrawerOpen: open }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setPreferencesModalOpen: (open) => set({ preferencesModalOpen: open }),
  setShortcutsModalOpen: (open) => set({ shortcutsModalOpen: open }),
  setActiveWorkspaceId: (id) => set({ activeWorkspaceId: id }),
  setReducedMotionSetting: (setting) => set({ reducedMotionSetting: setting }),
  toggleHighContrast: () => set((s) => ({ highContrast: !s.highContrast })),
}));

export function getActiveWorkspace(id: string): WorkspaceDescriptor {
  return WORKSPACE_ENVIRONMENTS.find((w) => w.id === id) ?? WORKSPACE_ENVIRONMENTS[0]!;
}
