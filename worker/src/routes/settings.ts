import { Hono } from 'hono';
import type { Env } from '../index';
import { requireAuth } from '../middleware/auth';

const settings = new Hono<{ Bindings: Env }>();

settings.use('/*', requireAuth);

// ─── GET /settings ────────────────────────────────────────────────────────────

settings.get('/', async (c) => {
  const userId = c.get('userId' as never) as string;

  const row = await c.env.DB.prepare(
    'SELECT active_wordlist_id, daily_new_words, daily_mode FROM user_settings WHERE user_id = ?',
  ).bind(userId).first<{ active_wordlist_id: string | null; daily_new_words: number; daily_mode: string }>();

  if (!row) {
    return c.json({ ok: true, data: { active_wordlist_id: null, daily_new_words: 20, daily_mode: 'dynamic' } });
  }

  return c.json({ ok: true, data: row });
});

// ─── PUT /settings ────────────────────────────────────────────────────────────

settings.put('/', async (c) => {
  const userId = c.get('userId' as never) as string;
  const body = await c.req.json<{
    active_wordlist_id?: string; daily_new_words?: number; daily_mode?: string;
  }>();

  const fields: string[] = [];
  const values: unknown[] = [];

  if (body.active_wordlist_id !== undefined) {
    fields.push('active_wordlist_id = ?');
    values.push(body.active_wordlist_id);
  }
  if (body.daily_new_words !== undefined) {
    fields.push('daily_new_words = ?');
    values.push(body.daily_new_words);
  }
  if (body.daily_mode !== undefined) {
    fields.push('daily_mode = ?');
    values.push(body.daily_mode);
  }

  if (fields.length === 0) {
    return c.json({ ok: false, error: '没有可更新的字段' }, 400);
  }

  fields.push('updated_at = ?');
  values.push(Date.now());
  values.push(userId);

  await c.env.DB.prepare(
    `UPDATE user_settings SET ${fields.join(', ')} WHERE user_id = ?`,
  ).bind(...values).run();

  return c.json({ ok: true, data: { updated: true } });
});

export default settings;
