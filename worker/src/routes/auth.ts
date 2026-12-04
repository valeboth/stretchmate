import { Hono } from 'hono';
import { z } from 'zod';
import { hashPassword, verifyPassword } from '../auth/pbkdf2';
import { allowRequest } from '../auth/rateLimit';
import { createSession, endSession } from '../auth/sessions';
import { verifyTurnstile } from '../auth/turnstile';
import type { AppEnv } from '../env';
import { sha256Hex } from '../lib/crypto';
import { HOUR_MS, MINUTE_MS, nowIso } from '../lib/time';
import { parseBody } from '../lib/validate';
import { approvalKeyboard, sendAdminMessage } from '../telegram/api';
import { tgText } from '../telegram/messages';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(10).max(200);

const signupSchema = z.object({
  email,
  displayName: z.string().trim().min(1).max(50),
  password,
  turnstileToken: z.string().min(1).max(4096),
});
const loginSchema = z.object({ email, password: z.string().min(1).max(200) });
const resetSchema = z.object({ token: z.string().min(1).max(200), password });

const SIGNUP_LIMIT = { count: 5, windowMs: HOUR_MS };
const LOGIN_LIMIT = { count: 10, windowMs: 15 * MINUTE_MS };

export const authRoutes = new Hono<AppEnv>();

const clientIp = (c: { req: { header: (name: string) => string | undefined } }) =>
  c.req.header('CF-Connecting-IP') ?? 'unknown';

authRoutes.get('/config', (c) => c.json({ turnstileSiteKey: c.env.TURNSTILE_SITE_KEY }));

authRoutes.post('/signup', async (c) => {
  const body = await parseBody(c, signupSchema);
  if (!body.ok) return body.response;
  const { email, displayName, password, turnstileToken } = body.data;
  const ip = clientIp(c);

  if (!(await allowRequest(c.env.DB, `signup:${ip}`, SIGNUP_LIMIT.count, SIGNUP_LIMIT.windowMs))) {
    return c.json({ error: 'rate_limited' }, 429);
  }
  if (!(await verifyTurnstile(c.env.TURNSTILE_SECRET_KEY, turnstileToken, ip))) {
    return c.json({ error: 'captcha_failed' }, 400);
  }

  const passwordHash = await hashPassword(password);
  const now = nowIso();
  const isAdmin = email === c.env.ADMIN_EMAIL.trim().toLowerCase();
  const created = await c.env.DB.prepare(
    `INSERT INTO users (id, email, display_name, password_hash, status, is_admin, created_at, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(email) DO NOTHING
     RETURNING id`,
  )
    .bind(
      crypto.randomUUID(),
      email,
      displayName,
      passwordHash,
      isAdmin ? 'approved' : 'pending',
      isAdmin ? 1 : 0,
      now,
      isAdmin ? now : null,
    )
    .first<{ id: string }>();

  if (created && !isAdmin) {
    c.executionCtx.waitUntil(
      sendAdminMessage(c.env, tgText.signupRequest(displayName, email), approvalKeyboard(created.id)),
    );
  }
  // Same response whether or not the email already existed, so accounts cannot be enumerated.
  return c.json({ status: 'pending' }, 202);
});

authRoutes.post('/login', async (c) => {
  const body = await parseBody(c, loginSchema);
  if (!body.ok) return body.response;
  const { email, password } = body.data;

  if (!(await allowRequest(c.env.DB, `login:${clientIp(c)}:${email}`, LOGIN_LIMIT.count, LOGIN_LIMIT.windowMs))) {
    return c.json({ error: 'rate_limited' }, 429);
  }

  const user = await c.env.DB.prepare('SELECT id, password_hash, status FROM users WHERE email = ?')
    .bind(email)
    .first<{ id: string; password_hash: string; status: string }>();
  const valid = await verifyPassword(password, user?.password_hash ?? null);

  if (!user || !valid || user.status === 'rejected' || user.status === 'revoked') {
    return c.json({ error: 'invalid_credentials' }, 401);
  }
  if (user.status === 'pending') return c.json({ error: 'pending' }, 403);

  await createSession(c, c.env.DB, user.id);
  return c.json({ ok: true });
});

authRoutes.post('/logout', async (c) => {
  await endSession(c, c.env.DB);
  return c.json({ ok: true });
});

authRoutes.post('/reset', async (c) => {
  const body = await parseBody(c, resetSchema);
  if (!body.ok) return body.response;
  const tokenHash = await sha256Hex(body.data.token);
  const now = nowIso();

  const reset = await c.env.DB.prepare(
    'SELECT user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
  )
    .bind(tokenHash, now)
    .first<{ user_id: string }>();
  if (!reset) return c.json({ error: 'invalid_token' }, 400);

  const passwordHash = await hashPassword(body.data.password);
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(passwordHash, reset.user_id),
    c.env.DB.prepare('UPDATE password_resets SET used_at = ? WHERE token_hash = ?').bind(now, tokenHash),
    c.env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(reset.user_id),
  ]);
  return c.json({ ok: true });
});
