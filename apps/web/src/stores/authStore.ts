import { create } from 'zustand';
import type { AuthUserDTO, PermissionCode, RoleCode } from '@staffora/shared';
import { api, bindApiAuthHandlers } from '@/lib/api';

interface AuthState {
  user: AuthUserDTO | null;
  accessToken: string | null;
  initialized: boolean;
  loading: boolean;

  bootstrapSession: () => Promise<void>;
  refreshAccessToken: () => Promise<string | null>;
  login: (email: string, password: string) => Promise<AuthUserDTO>;
  register: (fullName: string, email: string, password: string) => Promise<AuthUserDTO>;
  logout: () => Promise<void>;
  hasPermission: (perm: PermissionCode) => boolean;
  hasRole: (role: RoleCode) => boolean;
}

let inFlightRefresh: Promise<string | null> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  initialized: false,
  loading: false,

  bootstrapSession: async () => {
    if (get().initialized) return;
    set({ loading: true });
    try {
      await get().refreshAccessToken();
    } finally {
      set({ initialized: true, loading: false });
    }
  },

  refreshAccessToken: async () => {
    if (inFlightRefresh) return inFlightRefresh;
    inFlightRefresh = (async () => {
      try {
        const res = await api.post<{ data: { user: AuthUserDTO; accessToken: string } }>(
          '/api/auth/refresh',
          undefined,
          true,
        );
        set({ user: res.data.user, accessToken: res.data.accessToken });
        return res.data.accessToken;
      } catch {
        set({ user: null, accessToken: null });
        return null;
      } finally {
        inFlightRefresh = null;
      }
    })();
    return inFlightRefresh;
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const res = await api.post<{ data: { user: AuthUserDTO; accessToken: string } }>(
        '/api/auth/login',
        { email, password },
        true,
      );
      set({
        user: res.data.user,
        accessToken: res.data.accessToken,
        initialized: true,
        loading: false,
      });
      return res.data.user;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  register: async (fullName, email, password) => {
    set({ loading: true });
    try {
      const res = await api.post<{ data: { user: AuthUserDTO; accessToken: string } }>(
        '/api/auth/register',
        { fullName, email, password },
        true,
      );
      set({
        user: res.data.user,
        accessToken: res.data.accessToken,
        initialized: true,
        loading: false,
      });
      return res.data.user;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  logout: async () => {
    try {
      await api.post('/api/auth/logout', undefined, true);
    } catch {
      // Clear local session regardless
    }
    set({ user: null, accessToken: null });
  },

  hasPermission: (perm) => {
    const user = get().user;
    if (!user) return false;
    if (user.roles.includes('SUPER_ADMIN')) return true;
    return user.permissions.includes(perm);
  },

  hasRole: (role) => {
    const user = get().user;
    if (!user) return false;
    return user.roles.includes(role);
  },
}));

bindApiAuthHandlers(
  () => useAuthStore.getState().accessToken,
  () => useAuthStore.getState().refreshAccessToken(),
);
