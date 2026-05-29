import { create } from 'zustand';
import { profileStorage, clearAllUserData } from '../lib/storage';
import { authApi } from '../lib/api';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,
  error: null,

  initialize: async () => {
    set({ isLoading: true });
    const profile = await profileStorage.get();
    if (profile) {
      set({ user: profile.user, token: profile.token, isLoading: false });
    } else {
      set({ isLoading: false });
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    const res = await authApi.login(email, password);
    if (res.ok) {
      const profile = { user: res.data.user, token: res.data.token };
      await profileStorage.set(profile);
      set({ user: profile.user, token: profile.token, isLoading: false });
      return true;
    } else {
      set({ error: res.error, isLoading: false });
      return false;
    }
  },

  register: async (email, password) => {
    set({ isLoading: true, error: null });
    const res = await authApi.register(email, password);
    if (res.ok) {
      const profile = { user: res.data.user, token: res.data.token };
      await profileStorage.set(profile);
      set({ user: profile.user, token: profile.token, isLoading: false });
      return true;
    } else {
      set({ error: res.error, isLoading: false });
      return false;
    }
  },

  logout: async () => {
    await clearAllUserData();
    set({ user: null, token: null });
  },

  clearError: () => set({ error: null }),
}));
