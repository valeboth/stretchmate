import { stretches } from '@stretchmate/content';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setup } from './harness';

afterEach(() => {
  vi.unstubAllGlobals();
});

const byId = new Map(stretches.map((s) => [s.id, s]));
type Item = { position: number; exerciseId: string; durationSec: number; bilateral: boolean };

async function loggedIn() {
  const h = setup({ ADMIN_EMAIL: 'vale@example.com' });
  await h.call('POST', '/api/auth/signup', {
    email: 'vale@example.com',
    displayName: 'Vale',
    password: 'parola-lunga-1',
    turnstileToken: 't',
  });
  await h.call('POST', '/api/auth/login', { email: 'vale@example.com', password: 'parola-lunga-1' });
  return h;
}

async function completeOn(h: Awaited<ReturnType<typeof loggedIn>>, localDate: string, positions?: number[]) {
  const created = await h.call('POST', '/api/sessions', {
    mode: 'daily',
    minutes: 7,
    intensity: 'standard',
    equipment: [],
    localDate,
    tz: 'Europe/Bucharest',
  });
  const items = created.json!.items as Item[];
  await h.call('POST', `/api/sessions/${created.json!.id}/complete`, {
    completedPositions: positions ?? items.map((i) => i.position),
  });
  return items;
}

describe('GET /api/history', () => {
  it('lists completed sessions of the month with worked time and the streak', async () => {
    const h = await loggedIn();
    const items = await completeOn(h, '2026-12-05', [0, 1]);
    await completeOn(h, '2026-12-06');
    await completeOn(h, '2026-11-30');
    await h.call('POST', '/api/sessions', {
      mode: 'desk',
      minutes: 3,
      equipment: [],
      localDate: '2026-12-06',
      tz: 'Europe/Bucharest',
    });

    const res = await h.call('GET', '/api/history?month=2026-12&localDate=2026-12-07');
    expect(res.status).toBe(200);
    const sessions = res.json!.sessions as { localDate: string; exercises: number; workedSec: number }[];
    expect(sessions.map((s) => s.localDate)).toEqual(['2026-12-06', '2026-12-05']);
    const worked = items.slice(0, 2).reduce((acc, i) => acc + (i.bilateral ? 2 : 1) * i.durationSec, 0);
    expect(sessions[1]).toMatchObject({ exercises: 2, workedSec: worked });
    expect(res.json!.streak).toEqual({ current: 2, max: 2 });
  });

  it('validates the month', async () => {
    const h = await loggedIn();
    expect((await h.call('GET', '/api/history?month=2026-13')).status).toBe(400);
    expect((await h.call('GET', '/api/history')).status).toBe(400);
  });
});

describe('GET /api/body-map', () => {
  it('returns days since each zone was last stretched, null when never', async () => {
    const h = await loggedIn();
    const items = await completeOn(h, '2026-12-01');
    const res = await h.call('GET', '/api/body-map?localDate=2026-12-07');
    const zones = res.json!.zones as Record<string, number | null>;

    const touched = new Set(
      items.flatMap((i) => {
        const s = byId.get(i.exerciseId)!;
        return [...s.zones.primary, ...s.zones.secondary];
      }),
    );
    for (const [zone, days] of Object.entries(zones)) {
      expect(days).toBe(touched.has(zone as never) ? 6 : null);
    }
    expect(Object.keys(zones)).toHaveLength(14);
  });

  it('uses the most recent stretch and ignores future-dated rows', async () => {
    const h = await loggedIn();
    const userId = (h.db.prepare('SELECT id FROM users').get() as { id: string }).id;
    const insert = h.db.prepare(
      'INSERT INTO zone_exposures (user_id, local_date, zone, kind, amount) VALUES (?, ?, ?, ?, ?)',
    );
    insert.run(userId, '2026-12-01', 'calves', 'stretched', 60);
    insert.run(userId, '2026-12-05', 'calves', 'stretched', 60);
    insert.run(userId, '2026-12-09', 'neck', 'stretched', 60);
    insert.run(userId, '2026-12-06', 'quads', 'trained', 2);
    const zones = (await h.call('GET', '/api/body-map?localDate=2026-12-07')).json!.zones as Record<string, number | null>;
    expect(zones.calves).toBe(2);
    expect(zones.neck).toBeNull();
    expect(zones.quads).toBeNull();
  });
});

describe('GET /api/me', () => {
  it('includes the streak for the client’s local date', async () => {
    const h = await loggedIn();
    await completeOn(h, '2026-12-05');
    await completeOn(h, '2026-12-06');
    expect((await h.call('GET', '/api/me?localDate=2026-12-07')).json!.streak).toEqual({ current: 2, max: 2 });
    expect((await h.call('GET', '/api/me?localDate=2026-12-09')).json!.streak).toEqual({ current: 0, max: 2 });
  });
});
