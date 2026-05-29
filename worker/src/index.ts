import { Hono } from 'hono';
import { cors } from 'hono/cors';
import auth from './routes/auth';
import wordlists from './routes/wordlists';
import progress from './routes/progress';
import settings from './routes/settings';
import ai from './routes/ai';

export interface Env {
  DB: D1Database;
  AI: Ai;
  JWT_SECRET: string;
}

const app = new Hono<{ Bindings: Env }>();

// CORS — allow any localhost port (dev) + production domains
app.use('/*', cors({
  origin: (origin) => {
    if (!origin) return '*'; // mobile / curl
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return origin; // allow any local dev port
    }
    const allowed = [
      'https://wordflow.stylishlamb.com',   // custom domain (production)
      'https://wordflow-5ze.pages.dev',      // pages.dev main domain
    ];
    // Also allow all Cloudflare Pages preview deployment URLs (*.wordflow-5ze.pages.dev)
    if (origin.endsWith('.wordflow-5ze.pages.dev')) return origin;
    return allowed.includes(origin) ? origin : null;
  },
  allowHeaders: ['Content-Type', 'Authorization', 'X-Word-Id'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  credentials: true,
}));

// Health check
app.get('/', (c) => c.json({ ok: true, data: { service: 'WordFlow API', version: '1.0.0' } }));

// Routes
app.route('/auth', auth);
app.route('/wordlists', wordlists);
app.route('/progress', progress);
app.route('/settings', settings);
app.route('/ai', ai);

// 404 fallback
app.notFound((c) => c.json({ ok: false, error: '接口不存在' }, 404));

export default app;
