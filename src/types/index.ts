// ─── Word & Wordlist ─────────────────────────────────────────────────────────

export interface Word {
  id: string;
  word: string;
  pos: string;          // "v." | "n." | "adj." | "adv." | "prep." | "pron."
  definition: string;   // 中文释义
  example: string;      // 英文例句
  sort_order?: number;
}

export interface Wordlist {
  id: string;
  name: string;
  slug: string;
  description: string;
  word_count: number;
  is_free: number;      // 1=免费 0=付费
  is_system: number;
}

// ─── SM-2 Progress ───────────────────────────────────────────────────────────

export type Rating = 'know' | 'blur' | 'no';

export interface WordProgress {
  id?: string;
  user_id?: string;
  word_id: string;
  ease_factor: number;    // 熟悉度系数，初始 2.5
  interval_days: number;  // 当前复习间隔（天）
  repetitions: number;    // 连续答对次数
  next_review_date: string; // YYYY-MM-DD
  last_rating: Rating | null;
  updated_at: number;     // Unix timestamp (ms)
}

// ─── Today's Task ────────────────────────────────────────────────────────────

export type TaskPhase = 'recognize' | 'quiz' | 'passage' | 'result';
export type WordType = 'new' | 'review';

export interface TaskWord {
  word_id: string;
  type: WordType;
  word: Word;
}

export interface QuizQuestion {
  sentence: string;
  answer: string;
  options: string[];
  hint: string;
  word_id: string;
}

export interface TodayTask {
  task_date: string;         // YYYY-MM-DD
  total_words: number;
  word_queue: TaskWord[];    // 剩余待学词
  completed_word_ids: string[];
  completed_words: TaskWord[]; // 已学单词完整数据（供 Quiz 使用）
  current_index: number;
  phase: TaskPhase;
  quiz_score: { correct: number; total: number };
  ratings: Record<string, Rating>; // word_id → rating
}

// ─── Daily Stats ──────────────────────────────────────────────────────────────

export interface DailyStats {
  [date: string]: { correct: number; total: number };
}

// ─── User & Settings ──────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
}

export interface UserProfile {
  user: User;
  token: string;
}

export type DailyMode = 'dynamic' | 'fixed';

export interface UserSettings {
  active_wordlist_id: string | null;
  active_wordlist_slug: string | null;
  daily_new_words: number;
  daily_mode: DailyMode;
}

// ─── AI Passage ───────────────────────────────────────────────────────────────

export interface AIPassage {
  passage: string;
  highlights: string[];
}

// ─── API Responses ───────────────────────────────────────────────────────────

export interface ApiOk<T> {
  ok: true;
  data: T;
}

export interface ApiErr {
  ok: false;
  error: string;
}

export type ApiResponse<T> = ApiOk<T> | ApiErr;
