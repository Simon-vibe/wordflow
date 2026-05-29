import type { WordProgress, Rating } from '../types';

// ─── Rating → q value mapping ──────────────────────────────────────────────

const Q_MAP: Record<Rating, number> = {
  know: 4,
  blur: 2,
  no: 1,
};

// ─── Date helpers ─────────────────────────────────────────────────────────────

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ─── SM-2 Core ────────────────────────────────────────────────────────────────

/**
 * Apply SM-2 algorithm to a card given the user's rating.
 * Returns the updated progress fields (does NOT mutate the input).
 *
 * Spec from 03-algorithm.md:
 *   know → q=4, blur → q=2, no → q=1
 *   q >= 3 → correct path; else reset
 */
export function sm2(
  card: Pick<WordProgress, 'ease_factor' | 'interval_days' | 'repetitions'>,
  rating: Rating,
): Pick<WordProgress, 'ease_factor' | 'interval_days' | 'repetitions' | 'next_review_date'> {
  const q = Q_MAP[rating];
  let { ease_factor, interval_days, repetitions } = card;

  if (q >= 3) {
    // Correct answer — advance interval
    if (repetitions === 0) {
      interval_days = 1;
    } else if (repetitions === 1) {
      interval_days = 6;
    } else {
      interval_days = Math.round(interval_days * ease_factor);
    }
    repetitions += 1;
  } else {
    // Wrong or fuzzy — reset
    repetitions = 0;
    interval_days = 1;
  }

  // Update ease factor (clamped to minimum 1.3)
  ease_factor = ease_factor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  ease_factor = Math.max(1.3, ease_factor);

  const next_review_date = addDays(today(), interval_days);

  return { ease_factor, interval_days, repetitions, next_review_date };
}

// ─── Apply rating to a full WordProgress record ───────────────────────────────

export function applyRating(
  progress: WordProgress | null,
  word_id: string,
  rating: Rating,
): WordProgress {
  const base: Pick<WordProgress, 'ease_factor' | 'interval_days' | 'repetitions'> = progress ?? {
    ease_factor: 2.5,
    interval_days: 1,
    repetitions: 0,
  };

  const updated = sm2(base, rating);

  return {
    word_id,
    ease_factor: updated.ease_factor,
    interval_days: updated.interval_days,
    repetitions: updated.repetitions,
    next_review_date: updated.next_review_date,
    last_rating: rating,
    updated_at: Date.now(),
  };
}

// ─── Check if a word is due for review ───────────────────────────────────────

export function isDue(progress: WordProgress): boolean {
  return progress.next_review_date <= today();
}

// ─── Get mastery label for display ───────────────────────────────────────────

export function getMasteryLevel(progress: WordProgress | null): 'new' | 'learning' | 'known' {
  if (!progress) return 'new';
  if (progress.repetitions === 0) return 'learning';
  if (progress.interval_days >= 21) return 'known';
  return 'learning';
}
