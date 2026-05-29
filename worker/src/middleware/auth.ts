import { SignJWT, jwtVerify } from 'jose';
import type { Context, Next } from 'hono';
import type { Env } from '../index';

const EXPIRY = '30d';

export interface JWTPayload {
  sub: string;
  email: string;
}

export async function signToken(payload: JWTPayload, secret: string): Promise<string> {
  const key = new TextEncoder().encode(secret);
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(key);
}

export async function verifyToken(token: string, secret: string): Promise<JWTPayload | null> {
  try {
    const key = new TextEncoder().encode(secret);
    const { payload } = await jwtVerify(token, key);
    return { sub: payload.sub as string, email: payload['email'] as string };
  } catch {
    return null;
  }
}

// Middleware: attach user to context or return 401
export async function requireAuth(c: Context<{ Bindings: Env }>, next: Next) {
  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ ok: false, error: '未授权' }, 401);
  }

  const token = authHeader.slice(7);
  const payload = await verifyToken(token, c.env.JWT_SECRET);
  if (!payload) {
    return c.json({ ok: false, error: 'Token 无效或已过期' }, 401);
  }

  c.set('userId' as never, payload.sub);
  c.set('userEmail' as never, payload.email);
  await next();
}
