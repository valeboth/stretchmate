import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { SessionUser } from '../env';
import { randomToken, sha256Hex } from '../lib/crypto';
import { DAY_MS, isoIn, nowIso } from '../lib/time';

export const SESSION_COOKIE = 'sm_session';
const SESSION_MS = 90 * DAY_MS;
const EXTEND_AFTER_MS = DAY_MS;

export async function createSession(c: Context, db: D1Database, userId: string): Promise<void> {
  const token = randomToken();
  const now = nowIso();
  await db
    .prepare('INSERT INTO auth_sessions (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), userId, now, isoIn(SESSION_MS), now)
    .run();
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_MS / 1000,
  });
}

type SessionRow = {
  token_hash: string;
  last_seen_at: string;
  id: string;
  email: string;
  display_name: string;
  is_admin: number;
};

export async function loadSession(c: Context, db: D1Database): Promise<SessionUser | null> {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return null;
  const now = nowIso();
  const row = await db
    .prepare(
      `SELECT s.token_hash, s.last_seen_at, u.id, u.email, u.display_name, u.is_admin
       FROM auth_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'approved'`,
    )
    .bind(await sha256Hex(token), now)
    .first<SessionRow>();
  if (!row) return null;

  if (Date.now() - Date.parse(row.last_seen_at) > EXTEND_AFTER_MS) {
    await db
      .prepare('UPDATE auth_sessions SET expires_at = ?, last_seen_at = ? WHERE token_hash = ?')
      .bind(isoIn(SESSION_MS), now, row.token_hash)
      .run();
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: SESSION_MS / 1000,
    });
  }
  return { id: row.id, email: row.email, displayName: row.display_name, isAdmin: row.is_admin === 1 };
}

export async function endSession(c: Context, db: D1Database): Promise<void> {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    await db.prepare('DELETE FROM auth_sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: true });
}
