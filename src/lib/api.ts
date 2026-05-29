import { tokenStorage } from './storage';
import type { ApiResponse, Wordlist, Word, WordProgress, UserProfile, UserSettings, AIPassage, QuizQuestion } from '../types';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://wordflow-worker.simonvibe.workers.dev';

// ─── HTTP helper ──────────────────────────────────────────────────────────────

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  requireAuth = true,
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (requireAuth) {
    const token = await tokenStorage.get();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const json = await res.json();
    return json as ApiResponse<T>;
  } catch (err) {
    return { ok: false, error: '网络连接失败，请检查网络' };
  }
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  register(email: string, password: string) {
    return request<{ token: string; user: { id: string; email: string } }>(
      'POST', '/auth/register', { email, password }, false,
    );
  },

  login(email: string, password: string) {
    return request<{ token: string; user: { id: string; email: string } }>(
      'POST', '/auth/login', { email, password }, false,
    );
  },
};

// ─── Wordlists ────────────────────────────────────────────────────────────────

export const wordlistApi = {
  list() {
    return request<Wordlist[]>('GET', '/wordlists', undefined, false);
  },

  getWords(slug: string) {
    return request<{ wordlist_id: string; words: Word[] }>(
      'GET', `/wordlists/${slug}/words`, undefined, false,
    );
  },
};

// ─── Progress ─────────────────────────────────────────────────────────────────

export const progressApi = {
  sync(records: WordProgress[]) {
    return request<{ synced: number }>('POST', '/progress/sync', { records });
  },

  getAll() {
    return request<{ records: WordProgress[] }>('GET', '/progress');
  },
};

// ─── Settings ─────────────────────────────────────────────────────────────────

export const settingsApi = {
  get() {
    return request<UserSettings>('GET', '/settings');
  },

  update(patch: Partial<UserSettings>) {
    return request<UserSettings>('PUT', '/settings', patch);
  },
};

// ─── AI ───────────────────────────────────────────────────────────────────────

export const aiApi = {
  generatePassage(words: Array<{ word: string; pos: string; definition: string }>) {
    return request<AIPassage>('POST', '/ai/passage', { words });
  },

  generateQuestion(wordData: { word: string; pos: string; definition: string; example: string }) {
    return request<QuizQuestion>('POST', '/ai/question', wordData);
  },
};
