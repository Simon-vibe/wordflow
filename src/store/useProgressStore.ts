import { create } from 'zustand';
import { progressStorage, pendingStorage } from '../lib/storage';
import { saveAndQueueProgress } from '../lib/sync';
import { applyRating } from '../lib/sm2';
import type { WordProgress, Rating } from '../types';

type ProgressMap = Record<string, WordProgress>;

interface ProgressState {
  progressMap: ProgressMap;
  pendingCount: number;

  // Actions
  load: () => Promise<void>;
  rate: (word_id: string, rating: Rating) => Promise<void>;
  importRemote: (records: WordProgress[]) => Promise<void>;
  getProgress: (word_id: string) => WordProgress | null;
}

export const useProgressStore = create<ProgressState>((set, get) => ({
  progressMap: {},
  pendingCount: 0,

  load: async () => {
    const [progressMap, pending] = await Promise.all([
      progressStorage.getAll(),
      pendingStorage.getAll(),
    ]);
    set({ progressMap, pendingCount: pending.length });
  },

  rate: async (word_id, rating) => {
    const current = get().progressMap[word_id] ?? null;
    const updated = applyRating(current, word_id, rating);

    // Optimistic local update
    set((state) => ({
      progressMap: { ...state.progressMap, [word_id]: updated },
      pendingCount: state.pendingCount + 1,
    }));

    // Persist to storage + queue for sync
    await saveAndQueueProgress(updated);
  },

  importRemote: async (records) => {
    await progressStorage.upsertMany(records);
    const progressMap = await progressStorage.getAll();
    set({ progressMap });
  },

  getProgress: (word_id) => {
    return get().progressMap[word_id] ?? null;
  },
}));
