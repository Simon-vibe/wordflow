import { Hono } from 'hono';
import type { Env } from '../index';
import { requireAuth } from '../middleware/auth';

const wordlists = new Hono<{ Bindings: Env }>();

// ─── GET /wordlists ───────────────────────────────────────────────────────────

wordlists.get('/', async (c) => {
  const rows = await c.env.DB.prepare(
    'SELECT id, name, slug, description, word_count, is_free, is_system FROM wordlists ORDER BY is_system DESC, name ASC',
  ).all<{
    id: string; name: string; slug: string; description: string;
    word_count: number; is_free: number; is_system: number;
  }>();

  return c.json({ ok: true, data: rows.results });
});

// ─── GET /wordlists/:slug/words ───────────────────────────────────────────────

wordlists.get('/:slug/words', async (c) => {
  const slug = c.req.param('slug');

  const wl = await c.env.DB.prepare('SELECT id FROM wordlists WHERE slug = ?')
    .bind(slug)
    .first<{ id: string }>();

  if (!wl) {
    return c.json({ ok: false, error: '词库不存在' }, 404);
  }

  const rows = await c.env.DB.prepare(`
    SELECT w.id, w.word, w.pos, w.definition, w.example, ww.sort_order
    FROM wordlist_words ww
    JOIN words w ON w.id = ww.word_id
    WHERE ww.wordlist_id = ?
    ORDER BY ww.sort_order ASC
  `).bind(wl.id).all<{
    id: string; word: string; pos: string;
    definition: string; example: string; sort_order: number;
  }>();

  return c.json({ ok: true, data: { wordlist_id: wl.id, words: rows.results } });
});

export default wordlists;
