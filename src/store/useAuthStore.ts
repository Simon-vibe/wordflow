import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { profileStorage, clearAllUserData } from '../lib/storage';
import { authApi } from '../lib/api';
import { syncAfterLogin } from '../lib/sync';
import type { User } from '../types';

const GUEST_KEY = 'wf_is_guest';

interface AuthState {
  user: User | null;
  token: string | null;
  isGuest: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string) => Promise<boolean>;
  skipLogin: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isGuest: false,
  isLoading: true,
  error: null,

  initialize: async () => {
    set({ isLoading: true });
    const profile = await profileStorage.get();
    if (profile) {
      set({ user: profile.user, token: profile.token, isGuest: false, isLoading: false });
      return;
    }
    // Check if user previously chose to skip login
    const guestFlag = await AsyncStorage.getItem(GUEST_KEY);
    if (guestFlag === 'true') {
      set({ isGuest: true, isLoading: false });
      return;
    }
    set({ isLoading: false });
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    const res = await authApi.login(email, password);
    if (res.ok) {
      const profile = { user: res.data.user, token: res.data.token };
      await profileStorage.set(profile);
      // Clear guest flag
      await AsyncStorage.removeItem(GUEST_KEY);
      set({ user: profile.user, token: profile.token, isGuest: false, isLoading: false });
      // Upload any pending local data accumulated during guest usage
      syncAfterLogin(profile.token).catch(() => {});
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
      // Clear guest flag
      await AsyncStorage.removeItem(GUEST_KEY);
      set({ user: profile.user, token: profile.token, isGuest: false, isLoading: false });
      // Upload any pending local data accumulated during guest usage
      syncAfterLogin(profile.token).catch(() => {});
      return true;
    } else {
      set({ error: res.error, isLoading: false });
      return false;
    }
  },

  skipLogin: async () => {
    await AsyncStorage.setItem(GUEST_KEY, 'true');
    set({ isGuest: true, user: null, token: null });
  },

  logout: async () => {
    await clearAllUserData();
    await AsyncStorage.removeItem(GUEST_KEY);
    set({ user: null, token: null, isGuest: false });
  },

  clearError: () => set({ error: null }),
}));
