import { Hono } from 'hono';
import type { Env } from '../index';
import { requireAuth } from '../middleware/auth';

const progress = new Hono<{ Bindings: Env }>();

progress.use('/*', requireAuth);

// ─── POST /progress/sync ──────────────────────────────────────────────────────

progress.post('/sync', async (c) => {
  const userId = c.get('userId' as never) as string;
  const body = await c.req.json<{
    records: Array<{
      word_id: string; ease_factor: number; interval_days: number;
      repetitions: number; next_review_date: string; last_rating: string; updated_at: number;
    }>;
  }>();

  if (!Array.isArray(body.records) || body.records.length === 0) {
    return c.json({ ok: true, data: { synced: 0 } });
  }

  let synced = 0;

  for (const r of body.records) {
    // Check existing
    const existing = await c.env.DB.prepare(
      'SELECT id, updated_at FROM user_word_progress WHERE user_id = ? AND word_id = ?',
    ).bind(userId, r.word_id).first<{ id: string; updated_at: number }>();

    if (!existing) {
      // Insert new
      await c.env.DB.prepare(`
        INSERT INTO user_word_progress
          (id, user_id, word_id, ease_factor, interval_days, repetitions, next_review_date, last_rating, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        crypto.randomUUID(), userId, r.word_id, r.ease_factor, r.interval_days,
        r.repetitions, r.next_review_date, r.last_rating, r.updated_at,
      ).run();
      synced++;
    } else if (r.updated_at > existing.updated_at) {
      // Update if newer
      await c.env.DB.prepare(`
        UPDATE user_word_progress
        SET ease_factor=?, interval_days=?, repetitions=?, next_review_date=?, last_rating=?, updated_at=?
        WHERE id=?
      `).bind(
        r.ease_factor, r.interval_days, r.repetitions,
        r.next_review_date, r.last_rating, r.updated_at, existing.id,
      ).run();
      synced++;
    }
  }

  return c.json({ ok: true, data: { synced } });
});

// ─── GET /progress ────────────────────────────────────────────────────────────

progress.get('/', async (c) => {
  const userId = c.get('userId' as never) as string;

  const rows = await c.env.DB.prepare(`
    SELECT word_id, ease_factor, interval_days, repetitions, next_review_date, last_rating, updated_at
    FROM user_word_progress
    WHERE user_id = ?
  `).bind(userId).all();

  return c.json({ ok: true, data: { records: rows.results } });
});

export default progress;
