import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { vi } from 'vitest';
import type { Env } from '../src/env';
import { app } from '../src/index';

const migrationsDir = fileURLToPath(new URL('../migrations/', import.meta.url).href);

class FakeStatement {
  constructor(
    private readonly db: DatabaseSync,
    private readonly sql: string,
    private readonly params: SQLInputValue[] = [],
  ) {}

  bind(...params: unknown[]) {
    return new FakeStatement(this.db, this.sql, params as SQLInputValue[]);
  }

  async first<T>() {
    return (this.db.prepare(this.sql).get(...this.params) ?? null) as T | null;
  }

  async all<T>() {
    return { results: this.db.prepare(this.sql).all(...this.params) as T[], success: true, meta: {} };
  }

  async run() {
    const meta = this.db.prepare(this.sql).run(...this.params);
    return { success: true, results: [], meta };
  }
}

function fakeD1(): D1Database {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const file of readdirSync(migrationsDir).sort()) {
    db.exec(readFileSync(migrationsDir + file, 'utf8'));
  }
  const d1 = {
    prepare: (sql: string) => new FakeStatement(db, sql),
    batch: async (statements: FakeStatement[]) => {
      db.exec('BEGIN');
      try {
        const results = [];
        for (const s of statements) results.push(await s.run());
        db.exec('COMMIT');
        return results;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    raw: db,
  };
  return d1 as unknown as D1Database;
}

export type TelegramCall = { method: string; body: Record<string, unknown> };

export function setup(overrides: Partial<Env> = {}) {
  const env: Env = {
    DB: fakeD1(),
    ASSETS: {} as Fetcher,
    APP_URL: 'https://stretchmate.test',
    TURNSTILE_SITE_KEY: 'site-key',
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
    TELEGRAM_BOT_TOKEN: 'bot-token',
    TELEGRAM_WEBHOOK_SECRET: 'hook-secret',
    ADMIN_CHAT_ID: '4242',
    ADMIN_EMAIL: 'admin@example.com',
    ...overrides,
  };

  const telegram: TelegramCall[] = [];
  let turnstileOk = true;
  const oembed: Record<string, number> = {};
  const oembedCalls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.includes('turnstile')) return Response.json({ success: turnstileOk });
      if (url.includes('youtube.com/oembed')) {
        oembedCalls.push(url);
        const id = /watch%3Fv%3D([\w-]+)/.exec(url)?.[1] ?? '';
        return new Response('{}', { status: oembed[id] ?? 200 });
      }
      const method = url.split('/').pop()!;
      telegram.push({ method, body: JSON.parse(String(init?.body ?? '{}')) });
      return Response.json({ ok: true });
    }),
  );

  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil: (p: Promise<unknown>) => pending.push(p),
    passThroughOnException: () => {},
    props: {},
  } as unknown as ExecutionContext;

  let cookie = '';
  async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await app.request(
      path,
      {
        method,
        headers: {
          'content-type': 'application/json',
          'CF-Connecting-IP': '1.2.3.4',
          ...(cookie ? { cookie } : {}),
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      },
      env,
      ctx,
    );
    await Promise.all(pending.splice(0));
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const value = setCookie.split(';')[0]!;
      cookie = value.endsWith('=') ? '' : value;
    }
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: res.status, json, setCookie };
  }

  const webhook = (update: unknown, secret = 'hook-secret') =>
    call('POST', '/api/telegram/webhook', update, { 'X-Telegram-Bot-Api-Secret-Token': secret });

  return {
    env,
    telegram,
    call,
    webhook,
    setTurnstile: (ok: boolean) => {
      turnstileOk = ok;
    },
    oembed,
    oembedCalls,
    ctx,
    clearCookie: () => {
      cookie = '';
    },
    db: (env.DB as unknown as { raw: DatabaseSync }).raw,
  };
}
