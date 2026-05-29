import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { UserProfile, UserSettings, WordProgress, TodayTask, DailyStats, Word } from '../types';

// ─── Keys ─────────────────────────────────────────────────────────────────────

const KEYS = {
  USER_PROFILE: 'user:profile',
  USER_SETTINGS: 'user:settings',
  PROGRESS_ALL: 'progress:all',
  PROGRESS_PENDING: 'progress:pending',
  TASK_TODAY: 'task:today',
  STATS_DAILY: 'stats:daily',
  wordlist: (slug: string) => `wordlist:${slug}`,
} as const;

// ─── Secure Token Storage ─────────────────────────────────────────────────────
// SecureStore is not available on Web — fall back to localStorage (tokens are
// still protected by HTTPS + same-origin policy, acceptable for a PWA).

const TOKEN_KEY = 'wf_jwt_token';

export const tokenStorage = {
  async get(): Promise<string | null> {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined'
        ? localStorage.getItem(TOKEN_KEY)
        : null;
    }
    return SecureStore.getItemAsync(TOKEN_KEY);
  },
  async set(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(TOKEN_KEY, token);
      return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },
  async remove(): Promise<void> {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(TOKEN_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

// ─── Generic Helpers ──────────────────────────────────────────────────────────

async function read<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  return JSON.parse(raw) as T;
}

async function write<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

async function remove(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
}

// ─── User Profile ─────────────────────────────────────────────────────────────

export const profileStorage = {
  async get(): Promise<UserProfile | null> {
    return read<UserProfile>(KEYS.USER_PROFILE);
  },
  async set(profile: UserProfile): Promise<void> {
    await write(KEYS.USER_PROFILE, profile);
    await tokenStorage.set(profile.token);
  },
  async remove(): Promise<void> {
    await remove(KEYS.USER_PROFILE);
    await tokenStorage.remove();
  },
};

// ─── User Settings ────────────────────────────────────────────────────────────

const DEFAULT_SETTINGS: UserSettings = {
  active_wordlist_id: null,
  active_wordlist_slug: null,
  daily_new_words: 20,
  daily_mode: 'dynamic',
};

export const settingsStorage = {
  async get(): Promise<UserSettings> {
    return (await read<UserSettings>(KEYS.USER_SETTINGS)) ?? DEFAULT_SETTINGS;
  },
  async set(settings: UserSettings): Promise<void> {
    await write(KEYS.USER_SETTINGS, settings);
  },
  async patch(patch: Partial<UserSettings>): Promise<UserSettings> {
    const current = await settingsStorage.get();
    const updated = { ...current, ...patch };
    await write(KEYS.USER_SETTINGS, updated);
    return updated;
  },
};

// ─── Word Progress ────────────────────────────────────────────────────────────

type ProgressMap = Record<string, WordProgress>; // word_id → progress

export const progressStorage = {
  async getAll(): Promise<ProgressMap> {
    return (await read<ProgressMap>(KEYS.PROGRESS_ALL)) ?? {};
  },
  async setAll(map: ProgressMap): Promise<void> {
    await write(KEYS.PROGRESS_ALL, map);
  },
  async upsert(record: WordProgress): Promise<void> {
    const map = await progressStorage.getAll();
    map[record.word_id] = record;
    await write(KEYS.PROGRESS_ALL, map);
  },
  async upsertMany(records: WordProgress[]): Promise<void> {
    const map = await progressStorage.getAll();
    for (const r of records) {
      // Keep the newer one by updated_at
      const existing = map[r.word_id];
      if (!existing || r.updated_at >= existing.updated_at) {
        map[r.word_id] = r;
      }
    }
    await write(KEYS.PROGRESS_ALL, map);
  },
};

// ─── Pending Sync Queue ───────────────────────────────────────────────────────

type PendingMap = Record<string, WordProgress>; // word_id → latest pending record

export const pendingStorage = {
  async getAll(): Promise<WordProgress[]> {
    const map = (await read<PendingMap>(KEYS.PROGRESS_PENDING)) ?? {};
    return Object.values(map);
  },
  async add(record: WordProgress): Promise<void> {
    const map = (await read<PendingMap>(KEYS.PROGRESS_PENDING)) ?? {};
    // Deduplicate by word_id, keep latest
    const existing = map[record.word_id];
    if (!existing || record.updated_at >= existing.updated_at) {
      map[record.word_id] = record;
    }
    await write(KEYS.PROGRESS_PENDING, map);
  },
  async clear(): Promise<void> {
    await remove(KEYS.PROGRESS_PENDING);
  },
  async hasData(): Promise<boolean> {
    const map = await read<PendingMap>(KEYS.PROGRESS_PENDING);
    return !!map && Object.keys(map).length > 0;
  },
};

// ─── Today's Task ─────────────────────────────────────────────────────────────

export const taskStorage = {
  async get(): Promise<TodayTask | null> {
    return read<TodayTask>(KEYS.TASK_TODAY);
  },
  async set(task: TodayTask): Promise<void> {
    await write(KEYS.TASK_TODAY, task);
  },
  async clear(): Promise<void> {
    await remove(KEYS.TASK_TODAY);
  },
};

// ─── Daily Stats ──────────────────────────────────────────────────────────────

export const statsStorage = {
  async get(): Promise<DailyStats> {
    return (await read<DailyStats>(KEYS.STATS_DAILY)) ?? {};
  },
  async recordQuizResult(date: string, correct: number, total: number): Promise<void> {
    const stats = await statsStorage.get();
    const existing = stats[date] ?? { correct: 0, total: 0 };
    stats[date] = {
      correct: existing.correct + correct,
      total: existing.total + total,
    };
    // Keep only last 30 days
    const dates = Object.keys(stats).sort();
    if (dates.length > 30) {
      delete stats[dates[0]];
    }
    await write(KEYS.STATS_DAILY, stats);
  },
  async getWeeklyAccuracy(): Promise<number> {
    const stats = await statsStorage.get();
    const today = new Date();
    let correct = 0;
    let total = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const day = stats[key];
      if (day) {
        correct += day.correct;
        total += day.total;
      }
    }
    return total === 0 ? 0 : correct / total;
  },
};

// ─── Wordlist Cache ───────────────────────────────────────────────────────────

export const wordlistStorage = {
  async get(slug: string): Promise<Word[] | null> {
    return read<Word[]>(KEYS.wordlist(slug));
  },
  async set(slug: string, words: Word[]): Promise<void> {
    await write(KEYS.wordlist(slug), words);
  },
  async has(slug: string): Promise<boolean> {
    const raw = await AsyncStorage.getItem(KEYS.wordlist(slug));
    return raw !== null;
  },
};

// ─── Clear All (logout) ───────────────────────────────────────────────────────

export async function clearAllUserData(): Promise<void> {
  await Promise.all([
    profileStorage.remove(),
    remove(KEYS.USER_SETTINGS),
    remove(KEYS.TASK_TODAY),
    remove(KEYS.STATS_DAILY),
    // Keep progress:all and wordlist caches — don't delete learning data on logout
  ]);
}
