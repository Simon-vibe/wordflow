import { create } from 'zustand';
import { settingsStorage, wordlistStorage } from '../lib/storage';
import { wordlistApi, settingsApi } from '../lib/api';
import type { UserSettings, Wordlist, Word } from '../types';

interface SettingsState {
  settings: UserSettings;
  wordlists: Wordlist[];
  isLoading: boolean;

  // Actions
  load: () => Promise<void>;
  fetchWordlists: () => Promise<Wordlist[]>;
  activateWordlist: (wordlist: Wordlist) => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  ensureWordlistCached: (slug: string) => Promise<Word[]>;
}

const DEFAULT_SETTINGS: UserSettings = {
  active_wordlist_id: null,
  active_wordlist_slug: null,
  daily_new_words: 20,
  daily_mode: 'dynamic',
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  wordlists: [],
  isLoading: false,

  load: async () => {
    const settings = await settingsStorage.get();
    set({ settings });
  },

  fetchWordlists: async () => {
    const res = await wordlistApi.list();
    if (res.ok) {
      set({ wordlists: res.data });
      return res.data;
    }
    return [];
  },

  activateWordlist: async (wordlist) => {
    const patch: Partial<UserSettings> = {
      active_wordlist_id: wordlist.id,
      active_wordlist_slug: wordlist.slug,
    };
    const updated = await settingsStorage.patch(patch);
    set({ settings: updated });

    // Update on server (best-effort)
    settingsApi.update(patch).catch(() => {});

    // Ensure words are cached locally
    await get().ensureWordlistCached(wordlist.slug);
  },

  updateSettings: async (patch) => {
    const updated = await settingsStorage.patch(patch);
    set({ settings: updated });
    settingsApi.update(patch).catch(() => {});
  },

  ensureWordlistCached: async (slug) => {
    const cached = await wordlistStorage.get(slug);
    if (cached) return cached;

    // Download from server
    const res = await wordlistApi.getWords(slug);
    if (res.ok) {
      await wordlistStorage.set(slug, res.data.words);
      return res.data.words;
    }
    return [];
  },
}));
