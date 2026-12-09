import { afterEach, describe, expect, it, vi } from 'vitest';
import { setup } from './harness';

afterEach(() => {
  vi.unstubAllGlobals();
});

const andrei = { email: 'Andrei@Example.com', displayName: 'Andrei', password: 'parola-lunga-1', turnstileToken: 't' };

async function signupAndApprove(h: ReturnType<typeof setup>, user = andrei) {
  await h.call('POST', '/api/auth/signup', user);
  const id = (h.db.prepare('SELECT id FROM users WHERE email = ?').get(user.email.toLowerCase()) as { id: string }).id;
  await h.webhook({
    callback_query: { id: 'cb', data: `approve:${id}`, message: { chat: { id: 4242 }, message_id: 7 } },
  });
  return id;
}

describe('signup', () => {
  it('creates a pending account and notifies the admin with Approve/Reject buttons', async () => {
    const h = setup();
    const res = await h.call('POST', '/api/auth/signup', andrei);
    expect(res.status).toBe(202);
    expect(res.json).toEqual({ status: 'pending' });

    const row = h.db.prepare('SELECT * FROM users').get() as Record<string, unknown>;
    expect(row.email).toBe('andrei@example.com');
    expect(row.status).toBe('pending');
    expect(String(row.password_hash)).toMatch(/^PBKDF2-SHA256\$100000\$[\w-]{22}\$[\w-]{43}$/);

    expect(h.telegram).toHaveLength(1);
    expect(h.telegram[0]!.method).toBe('sendMessage');
    expect(h.telegram[0]!.body.text).toBe('Andrei (andrei@example.com) vrea cont');
    expect(JSON.stringify(h.telegram[0]!.body.reply_markup)).toContain(`approve:${row.id}`);
  });

  it('refuses a second account for the same email, including Gmail and +tag variants', async () => {
    const h = setup();
    await h.call('POST', '/api/auth/signup', { ...andrei, email: 'Ion.Popescu@gmail.com' });
    for (const variant of ['ion.popescu@gmail.com', 'IONPOPESCU@gmail.com', 'ion.popescu+stretch@googlemail.com']) {
      const again = await h.call('POST', '/api/auth/signup', { ...andrei, email: variant, displayName: 'Altcineva' });
      expect(again.status).toBe(409);
      expect(again.json).toEqual({ error: 'email_taken' });
    }
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM users').get()).toEqual({ n: 1 });
    expect(h.telegram).toHaveLength(1);
  });

  it('logs in with any variant of the same address', async () => {
    const h = setup({ ADMIN_EMAIL: 'ion.popescu@gmail.com' });
    await h.call('POST', '/api/auth/signup', { ...andrei, email: 'IonPopescu+x@gmail.com' });
    const res = await h.call('POST', '/api/auth/login', { email: 'ion.popescu@gmail.com', password: andrei.password });
    expect(res.status).toBe(200);
    expect(h.db.prepare('SELECT is_admin FROM users').get()).toEqual({ is_admin: 1 });
  });

  it('rejects short passwords and failed captchas', async () => {
    const h = setup();
    expect((await h.call('POST', '/api/auth/signup', { ...andrei, password: 'scurta' })).status).toBe(400);
    h.setTurnstile(false);
    const res = await h.call('POST', '/api/auth/signup', andrei);
    expect(res.status).toBe(400);
    expect(res.json).toEqual({ error: 'captcha_failed' });
  });

  it('allows 5 signups per hour per IP', async () => {
    const h = setup();
    for (let i = 0; i < 5; i++) {
      expect((await h.call('POST', '/api/auth/signup', { ...andrei, email: `u${i}@example.com` })).status).toBe(202);
    }
    expect((await h.call('POST', '/api/auth/signup', { ...andrei, email: 'u6@example.com' })).status).toBe(429);
  });

  it('auto-approves ADMIN_EMAIL as admin without a Telegram request', async () => {
    const h = setup();
    await h.call('POST', '/api/auth/signup', { ...andrei, email: 'ADMIN@example.com' });
    const row = h.db.prepare('SELECT status, is_admin FROM users').get() as Record<string, unknown>;
    expect(row).toEqual({ status: 'approved', is_admin: 1 });
    expect(h.telegram).toHaveLength(0);
    expect((await h.call('POST', '/api/auth/login', { email: 'admin@example.com', password: andrei.password })).status).toBe(200);
    expect((await h.call('GET', '/api/me')).json).toMatchObject({ isAdmin: true });
  });
});

describe('login and session', () => {
  it('tells pending users to wait, then logs them in once approved', async () => {
    const h = setup();
    await h.call('POST', '/api/auth/signup', andrei);
    const pending = await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password });
    expect(pending.status).toBe(403);
    expect(pending.json).toEqual({ error: 'pending' });

    await signupAndApprove(h);
    const res = await h.call('POST', '/api/auth/login', { email: 'andrei@example.com', password: andrei.password });
    expect(res.status).toBe(200);
    expect(res.setCookie).toMatch(/^sm_session=[\w-]{43};/);
    expect(res.setCookie).toContain('Max-Age=7776000');
    expect(res.setCookie).toContain('HttpOnly');
    expect(res.setCookie).toContain('Secure');
    expect(res.setCookie).toContain('SameSite=Lax');
    expect(res.setCookie).toContain('Path=/');

    const stored = h.db.prepare('SELECT token_hash FROM auth_sessions').get() as { token_hash: string };
    expect(res.setCookie).not.toContain(stored.token_hash);

    const me = await h.call('GET', '/api/me');
    expect(me.status).toBe(200);
    expect(me.json).toEqual({
      displayName: 'Andrei',
      email: 'andrei@example.com',
      isAdmin: false,
      streak: { current: 0, max: 0 },
      week: { activeDays: 0, minutes: 0 },
      brokenVideos: [],
      testDue: false,
      avoidToConfirm: null,
      settings: { avoidAreas: [], disclaimerAcceptedAt: null },
    });
  });

  it('gives rejected users, wrong passwords and unknown emails the same error', async () => {
    const h = setup();
    await h.call('POST', '/api/auth/signup', andrei);
    const id = (h.db.prepare('SELECT id FROM users').get() as { id: string }).id;
    await h.webhook({ callback_query: { id: 'cb', data: `reject:${id}`, message: { chat: { id: 4242 }, message_id: 7 } } });

    const rejected = await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password });
    const wrong = await h.call('POST', '/api/auth/login', { email: andrei.email, password: 'gresita-123' });
    const unknown = await h.call('POST', '/api/auth/login', { email: 'nimeni@example.com', password: andrei.password });
    for (const r of [rejected, wrong, unknown]) {
      expect(r.status).toBe(401);
      expect(r.json).toEqual({ error: 'invalid_credentials' });
    }
  });

  it('allows 10 login attempts per 15 minutes per IP + email', async () => {
    const h = setup();
    for (let i = 0; i < 10; i++) {
      expect((await h.call('POST', '/api/auth/login', { email: 'x@example.com', password: 'gresita-123' })).status).toBe(401);
    }
    expect((await h.call('POST', '/api/auth/login', { email: 'x@example.com', password: 'gresita-123' })).status).toBe(429);
    expect((await h.call('POST', '/api/auth/login', { email: 'y@example.com', password: 'gresita-123' })).status).toBe(401);
  });

  it('requires a session on protected routes and clears it on logout', async () => {
    const h = setup();
    expect((await h.call('GET', '/api/me')).status).toBe(401);
    await signupAndApprove(h);
    await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password });
    expect((await h.call('GET', '/api/me')).status).toBe(200);

    const out = await h.call('POST', '/api/auth/logout');
    expect(out.status).toBe(200);
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM auth_sessions').get()).toEqual({ n: 0 });
    expect((await h.call('GET', '/api/me')).status).toBe(401);
  });

  it('extends the session at most once a day', async () => {
    const h = setup();
    await signupAndApprove(h);
    await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password });
    const before = h.db.prepare('SELECT expires_at, last_seen_at FROM auth_sessions').get() as Record<string, string>;

    await h.call('GET', '/api/me');
    expect(h.db.prepare('SELECT expires_at, last_seen_at FROM auth_sessions').get()).toEqual(before);

    h.db.prepare('UPDATE auth_sessions SET last_seen_at = ?, expires_at = ?').run('2000-01-01T00:00:00.000Z', '2999-01-01T00:00:00.000Z');
    await h.call('GET', '/api/me');
    const after = h.db.prepare('SELECT expires_at, last_seen_at FROM auth_sessions').get() as {
      expires_at: string;
      last_seen_at: string;
    };
    expect(after.last_seen_at > '2000-01-02').toBe(true);
    expect(after.expires_at < '2999-01-01').toBe(true);
  });

  it('rejects expired sessions', async () => {
    const h = setup();
    await signupAndApprove(h);
    await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password });
    h.db.prepare('UPDATE auth_sessions SET expires_at = ?').run('2000-01-01T00:00:00.000Z');
    expect((await h.call('GET', '/api/me')).status).toBe(401);
  });
});

describe('telegram webhook', () => {
  it('rejects a wrong secret or a foreign chat with 403 and does nothing', async () => {
    const h = setup();
    await h.call('POST', '/api/auth/signup', andrei);
    const id = (h.db.prepare('SELECT id FROM users').get() as { id: string }).id;
    const approve = { callback_query: { id: 'cb', data: `approve:${id}`, message: { chat: { id: 4242 }, message_id: 7 } } };

    expect((await h.webhook(approve, 'wrong')).status).toBe(403);
    const foreign = { callback_query: { ...approve.callback_query, message: { chat: { id: 999 }, message_id: 7 } } };
    expect((await h.webhook(foreign)).status).toBe(403);
    expect(h.db.prepare('SELECT status FROM users').get()).toEqual({ status: 'pending' });
  });

  it('approves, answers the callback and edits the original message', async () => {
    const h = setup();
    await signupAndApprove(h);
    expect(h.db.prepare('SELECT status FROM users').get()).toEqual({ status: 'approved' });
    const methods = h.telegram.map((t) => t.method);
    expect(methods).toContain('answerCallbackQuery');
    const edit = h.telegram.find((t) => t.method === 'editMessageText')!;
    expect(edit.body).toMatchObject({ chat_id: 4242, message_id: 7, text: '✅ Aprobat: Andrei' });
  });

  it('does not change an account that was already handled', async () => {
    const h = setup();
    const id = await signupAndApprove(h);
    h.telegram.length = 0;
    await h.webhook({ callback_query: { id: 'cb2', data: `reject:${id}`, message: { chat: { id: 4242 }, message_id: 7 } } });
    expect(h.db.prepare('SELECT status FROM users').get()).toEqual({ status: 'approved' });
    expect(h.telegram.map((t) => t.method)).toEqual(['answerCallbackQuery']);
  });

  it('/pending lists waiting accounts with buttons; /users lists approved ones', async () => {
    const h = setup();
    await h.call('POST', '/api/auth/signup', { ...andrei, email: 'b@example.com', displayName: 'Bianca' });
    await signupAndApprove(h);
    h.telegram.length = 0;

    await h.webhook({ message: { chat: { id: 4242 }, text: '/pending' } });
    expect(h.telegram).toHaveLength(1);
    expect(h.telegram[0]!.body.text).toBe('Bianca (b@example.com) vrea cont');
    expect(h.telegram[0]!.body.reply_markup).toBeDefined();

    h.telegram.length = 0;
    await h.webhook({ message: { chat: { id: 4242 }, text: '/users' } });
    expect(h.telegram[0]!.body.text).toBe('• Andrei (andrei@example.com) — ultima sesiune: niciodată');
  });

  it('/revoke blocks the account and deletes its sessions', async () => {
    const h = setup();
    await signupAndApprove(h);
    await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password });

    await h.webhook({ message: { chat: { id: 4242 }, text: '/revoke andrei@example.com' } });
    expect(h.db.prepare('SELECT status FROM users').get()).toEqual({ status: 'revoked' });
    expect((await h.call('GET', '/api/me')).status).toBe(401);
    const login = await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password });
    expect(login.json).toEqual({ error: 'invalid_credentials' });
  });

  it('/reset sends a one-hour link that sets a new password once and ends all sessions', async () => {
    const h = setup();
    await signupAndApprove(h);
    await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password });
    h.telegram.length = 0;

    await h.webhook({ message: { chat: { id: 4242 }, text: '/reset andrei@example.com' } });
    const text = String(h.telegram[0]!.body.text);
    const token = /reset\?token=([\w-]+)/.exec(text)![1]!;
    expect(text).toContain('https://stretchmate.test/reset?token=');

    const expires = (h.db.prepare('SELECT expires_at FROM password_resets').get() as { expires_at: string }).expires_at;
    expect(Math.abs(Date.parse(expires) - Date.now() - 3_600_000)).toBeLessThan(5_000);

    expect((await h.call('POST', '/api/auth/reset', { token, password: 'parola-noua-22' })).status).toBe(200);
    expect((await h.call('GET', '/api/me')).status).toBe(401);
    expect((await h.call('POST', '/api/auth/reset', { token, password: 'alta-parola-33' })).status).toBe(400);
    expect((await h.call('POST', '/api/auth/login', { email: andrei.email, password: andrei.password })).status).toBe(401);
    expect((await h.call('POST', '/api/auth/login', { email: andrei.email, password: 'parola-noua-22' })).status).toBe(200);
  });

  it('rejects expired reset links', async () => {
    const h = setup();
    await signupAndApprove(h);
    await h.webhook({ message: { chat: { id: 4242 }, text: '/reset andrei@example.com' } });
    const token = /reset\?token=([\w-]+)/.exec(String(h.telegram.at(-1)!.body.text))![1]!;
    h.db.prepare('UPDATE password_resets SET expires_at = ?').run('2000-01-01T00:00:00.000Z');
    expect((await h.call('POST', '/api/auth/reset', { token, password: 'parola-noua-22' })).status).toBe(400);
  });
});

describe('forgot password', () => {
  it('sends the admin a request with a button that produces a working reset link', async () => {
    const h = setup();
    await signupAndApprove(h);
    h.telegram.length = 0;

    const res = await h.call('POST', '/api/auth/forgot', { email: 'ANDREI@example.com' });
    expect(res.status).toBe(202);
    expect(h.telegram).toHaveLength(1);
    expect(h.telegram[0]!.body.text).toBe('Andrei (andrei@example.com) a uitat parola');
    const userId = (h.db.prepare('SELECT id FROM users').get() as { id: string }).id;
    expect(JSON.stringify(h.telegram[0]!.body.reply_markup)).toContain(`reset:${userId}`);

    await h.webhook({ callback_query: { id: 'cb', data: `reset:${userId}`, message: { chat: { id: 4242 }, message_id: 9 } } });
    const edit = h.telegram.find((t) => t.method === 'editMessageText')!;
    expect(edit.body).toMatchObject({ chat_id: 4242, message_id: 9 });
    const token = /reset\?token=([\w-]+)/.exec(String(edit.body.text))![1]!;
    expect((await h.call('POST', '/api/auth/reset', { token, password: 'parola-noua-22' })).status).toBe(200);
    expect((await h.call('POST', '/api/auth/login', { email: andrei.email, password: 'parola-noua-22' })).status).toBe(200);
  });

  it('answers the same for unknown or not-approved accounts without bothering the admin', async () => {
    const h = setup();
    await h.call('POST', '/api/auth/signup', andrei);
    h.telegram.length = 0;
    for (const email of ['nimeni@example.com', andrei.email]) {
      const res = await h.call('POST', '/api/auth/forgot', { email });
      expect(res.status).toBe(202);
      expect(res.json).toEqual({ ok: true });
    }
    expect(h.telegram).toHaveLength(0);
  });

  it('limits requests to 5 per hour per IP', async () => {
    const h = setup();
    for (let i = 0; i < 5; i++) expect((await h.call('POST', '/api/auth/forgot', { email: `a${i}@example.com` })).status).toBe(202);
    expect((await h.call('POST', '/api/auth/forgot', { email: 'a9@example.com' })).status).toBe(429);
  });
});

describe('config', () => {
  it('exposes the public Turnstile site key without a session', async () => {
    const h = setup();
    expect((await h.call('GET', '/api/auth/config')).json).toEqual({ turnstileSiteKey: 'site-key' });
  });
});
