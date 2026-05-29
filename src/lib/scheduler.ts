import type { TaskWord, WordProgress, Word, TodayTask } from '../types';
import { progressStorage, settingsStorage, wordlistStorage, statsStorage } from './storage';
import { isDue, today } from './sm2';

// ─── Generate Today's Task ────────────────────────────────────────────────────

/**
 * Implements the 5-step scheduling algorithm from 03-algorithm.md.
 */
export async function generateTodayTask(): Promise<TodayTask | null> {
  const settings = await settingsStorage.get();

  if (!settings.active_wordlist_slug) {
    return null; // No wordlist activated
  }

  // Load word list from local cache
  const words = await wordlistStorage.get(settings.active_wordlist_slug);
  if (!words || words.length === 0) return null;

  const wordMap: Record<string, Word> = {};
  for (const w of words) wordMap[w.id] = w;

  // Load all progress records
  const progressMap = await progressStorage.getAll();

  // ── Step 1: Due review words ───────────────────────────────────────────────
  const reviewWords: TaskWord[] = [];
  for (const [word_id, progress] of Object.entries(progressMap)) {
    if (wordMap[word_id] && isDue(progress)) {
      reviewWords.push({ word_id, type: 'review', word: wordMap[word_id] });
    }
  }

  const { daily_new_words, daily_mode } = settings;

  // ── Step 2: New word quota ─────────────────────────────────────────────────
  let newWordQuota = 0;
  const onlyReview = reviewWords.length >= daily_new_words;

  if (!onlyReview) {
    newWordQuota = daily_new_words - reviewWords.length;

    // ── Step 3: Dynamic adjustment ─────────────────────────────────────────
    if (daily_mode === 'dynamic') {
      const accuracy = await statsStorage.getWeeklyAccuracy();
      if (accuracy > 0.85) {
        newWordQuota = Math.floor(newWordQuota * 1.1);
      } else if (accuracy < 0.6) {
        newWordQuota = Math.floor(newWordQuota * 0.8);
      }
      newWordQuota = Math.min(newWordQuota, daily_new_words);
    }
  }

  // ── Step 4: Pick new words (never seen before) ────────────────────────────
  const newWords: TaskWord[] = [];
  if (newWordQuota > 0) {
    // Words from active wordlist sorted by sort_order, skip already in progress
    const unseenWords = words
      .filter((w) => !progressMap[w.id])
      .slice(0, newWordQuota);

    for (const w of unseenWords) {
      newWords.push({ word_id: w.id, type: 'new', word: w });
    }
  }

  // ── Step 5: Merge — reviews first, then new ───────────────────────────────
  const wordQueue: TaskWord[] = [...reviewWords, ...newWords];

  if (wordQueue.length === 0) return null;

  const task: TodayTask = {
    task_date: today(),
    total_words: wordQueue.length,
    word_queue: wordQueue,
    completed_word_ids: [],
    completed_words: [],  // populated as user completes recognize phase
    current_index: 0,
    phase: 'recognize',
    quiz_score: { correct: 0, total: 0 },
    ratings: {},
  };

  return task;
}

// ─── Get task stats for home screen ──────────────────────────────────────────

export interface TaskStats {
  newCount: number;
  reviewCount: number;
  estimatedMinutes: number;
  onlyReview: boolean;
}

export function getTaskStats(task: TodayTask): TaskStats {
  const newCount = task.word_queue.filter((w) => w.type === 'new').length
    + task.completed_word_ids.filter((id) =>
      task.word_queue.find((w) => w.word_id === id)?.type === 'new'
    ).length;
  const reviewCount = task.total_words - newCount;
  // Rough estimate: ~30s per word
  const estimatedMinutes = Math.max(1, Math.round((task.total_words * 30) / 60));
  const onlyReview = newCount === 0;

  return { newCount, reviewCount, estimatedMinutes, onlyReview };
}

// ─── Streak calculation ───────────────────────────────────────────────────────

export async function calculateStreak(): Promise<number> {
  const progress = await progressStorage.getAll();
  const datesSet = new Set<string>();

  for (const p of Object.values(progress)) {
    // A word was learned on the day before next_review_date - interval_days
    const learnDate = new Date(p.next_review_date + 'T00:00:00Z');
    learnDate.setUTCDate(learnDate.getUTCDate() - p.interval_days);
    datesSet.add(learnDate.toISOString().slice(0, 10));
  }

  let streak = 0;
  const d = new Date();
  while (true) {
    const key = d.toISOString().slice(0, 10);
    if (!datesSet.has(key)) break;
    streak++;
    d.setDate(d.getDate() - 1);
  }

  return streak;
}
