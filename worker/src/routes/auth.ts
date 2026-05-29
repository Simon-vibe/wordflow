import { Hono } from 'hono';
import type { Env } from '../index';
import { signToken } from '../middleware/auth';

const auth = new Hono<{ Bindings: Env }>();

// ─── Helper: hash password (SHA-256 based for Workers compatibility) ──────────
// Note: bcrypt is not available in Workers. Use SubtleCrypto PBKDF2.

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: encoder.encode(salt), iterations: 100_000, hash: 'SHA-256' },
    keyMaterial, 256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

function generateSalt(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

function generateId(): string {
  return crypto.randomUUID();
}

// ─── POST /auth/register ──────────────────────────────────────────────────────

auth.post('/register', async (c) => {
  const body = await c.req.json<{ email?: string; password?: string }>();
  const email = body.email?.trim().toLowerCase();
  const password = body.password;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ ok: false, error: '邮箱格式不正确' }, 400);
  }
  if (!password || password.length < 8) {
    return c.json({ ok: false, error: '密码不能少于 8 位' }, 400);
  }

  // Check duplicate email
  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    return c.json({ ok: false, error: '该邮箱已被注册' }, 409);
  }

  const id = generateId();
  const salt = generateSalt();
  const hashed = `${salt}:${await hashPassword(password, salt)}`;
  const now = Date.now();

  await c.env.DB.prepare(
    'INSERT INTO users (id, email, password, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
  ).bind(id, email, hashed, now, now).run();

  // Initialize user settings
  await c.env.DB.prepare(
    'INSERT INTO user_settings (user_id, updated_at) VALUES (?, ?)',
  ).bind(id, now).run();

  const token = await signToken({ sub: id, email }, c.env.JWT_SECRET);

  return c.json({ ok: true, data: { token, user: { id, email } } }, 201);
});

// ─── POST /auth/login ─────────────────────────────────────────────────────────

auth.post('/login', async (c) => {
  const body = await c.req.json<{ email?: string; password?: string }>();
  const email = body.email?.trim().toLowerCase();
  const password = body.password;

  if (!email || !password) {
    return c.json({ ok: false, error: '请填写邮箱和密码' }, 400);
  }

  const user = await c.env.DB.prepare(
    'SELECT id, email, password FROM users WHERE email = ?',
  ).bind(email).first<{ id: string; email: string; password: string }>();

  if (!user) {
    return c.json({ ok: false, error: '邮箱或密码错误' }, 401);
  }

  const [salt, stored] = user.password.split(':');
  const attempted = await hashPassword(password, salt);

  if (attempted !== stored) {
    return c.json({ ok: false, error: '邮箱或密码错误' }, 401);
  }

  const token = await signToken({ sub: user.id, email: user.email }, c.env.JWT_SECRET);

  return c.json({ ok: true, data: { token, user: { id: user.id, email: user.email } } });
});

export default auth;
