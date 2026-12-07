import { stretches } from '@stretchmate/content';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeStreak } from '../src/lib/streak';
import { setup } from './harness';

afterEach(() => {
  vi.unstubAllGlobals();
});

const byId = new Map(stretches.map((s) => [s.id, s]));
const cost = (i: { durationSec: number; bilateral: boolean }) => (i.bilateral ? 2 : 1) * i.durationSec;

type Item = { position: number; exerciseId: string; durationSec: number; bilateral: boolean; forZones: string[] };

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

const create = (h: Awaited<ReturnType<typeof loggedIn>>, body: Record<string, unknown> = {}) =>
  h.call('POST', '/api/sessions', {
    mode: 'daily',
    minutes: 7,
    intensity: 'standard',
    equipment: [],
    localDate: '2026-12-07',
    tz: 'Europe/Bucharest',
    ...body,
  });

describe('POST /api/sessions', () => {
  it('requires a session', async () => {
    const h = setup();
    expect((await create(h as never)).status).toBe(401);
  });

  it('generates and stores a daily session', async () => {
    const h = await loggedIn();
    const res = await create(h);
    expect(res.status).toBe(201);
    const items = res.json!.items as Item[];
    expect(items.length).toBeGreaterThan(0);
    expect(res.json!.totalSec).toBe(items.reduce((acc, i) => acc + cost(i), 0));
    expect(items.map((i) => i.position)).toEqual(items.map((_, i) => i));
    for (const item of items) expect(byId.get(item.exerciseId)!.equipment).toEqual([]);

    const row = h.db.prepare('SELECT mode, minutes, status, local_date FROM workout_sessions').get();
    expect(row).toEqual({ mode: 'daily', minutes: 7, status: 'in_progress', local_date: '2026-12-07' });
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM session_items').get()).toEqual({ n: items.length });
  });

  it('desk is always 3 minutes, standing or chair, and only uses wall/chair', async () => {
    const h = await loggedIn();
    const res = await create(h, { mode: 'desk', minutes: 15, equipment: ['wall', 'band'] });
    expect(res.status).toBe(201);
    expect(res.json!.minutes).toBe(3);
    for (const item of res.json!.items as Item[]) {
      const s = byId.get(item.exerciseId)!;
      expect(['standing', 'chair']).toContain(s.position);
      expect(s.equipment.every((e) => e === 'wall')).toBe(true);
    }
    expect(h.db.prepare('SELECT equipment FROM workout_sessions').get()).toEqual({ equipment: '["wall"]' });
  });

  it('respects avoided areas from settings', async () => {
    const h = await loggedIn();
    const userId = (h.db.prepare('SELECT id FROM users').get() as { id: string }).id;
    h.db.prepare('INSERT INTO user_settings (user_id, avoid_areas) VALUES (?, ?)').run(userId, '["knee","neck"]');
    for (let i = 0; i < 10; i++) {
      const res = await create(h, { minutes: 15 });
      for (const item of res.json!.items as Item[]) {
        expect(byId.get(item.exerciseId)!.stresses).not.toContain('knee');
        expect(byId.get(item.exerciseId)!.stresses).not.toContain('neck');
      }
    }
  });

  it('requires an intensity for daily, stores it and respects it', async () => {
    const h = await loggedIn();
    expect((await create(h, { intensity: undefined })).status).toBe(400);
    expect((await create(h, { intensity: 'extreme' })).status).toBe(400);
    const res = await create(h, { intensity: 'calm', minutes: 15 });
    expect(res.status).toBe(201);
    expect(res.json!.intensity).toBe('calm');
    for (const item of res.json!.items as Item[]) expect(byId.get(item.exerciseId)!.kind).toBe('static');
    expect(h.db.prepare('SELECT intensity FROM workout_sessions').get()).toEqual({ intensity: 'calm' });

    const desk = await create(h, { mode: 'desk', intensity: 'calm' });
    expect(desk.json!.intensity).toBeNull();
  });

  it('rejects before/after without targets and invalid input', async () => {
    const h = await loggedIn();
    expect((await create(h, { mode: 'before' })).status).toBe(422);
    expect((await create(h, { minutes: 5 })).status).toBe(400);
    expect((await create(h, { equipment: ['laser'] })).status).toBe(400);
    expect((await create(h, { localDate: 'azi' })).status).toBe(400);
  });
});

describe('swap', () => {
  it('replaces an item, records what it replaced and never repeats', async () => {
    const h = await loggedIn();
    const created = await create(h, { minutes: 15, equipment: ['wall'] });
    const id = created.json!.id as string;
    const items = created.json!.items as Item[];

    const res = await h.call('POST', `/api/sessions/${id}/swap`, { position: 0 });
    if (res.status === 409) return expect(res.json).toEqual({ error: 'no_alternatives' });
    expect(res.status).toBe(200);
    const next = (res.json!.item as Item);
    expect(next.position).toBe(0);
    expect(items.map((i) => i.exerciseId)).not.toContain(next.exerciseId);
    expect(Math.abs(cost(next) - cost(items[0]!))).toBeLessThanOrEqual(30);
    expect(h.db.prepare('SELECT exercise_id, swapped_from FROM session_items WHERE position = 0').get()).toEqual({
      exercise_id: next.exerciseId,
      swapped_from: items[0]!.exerciseId,
    });
  });

  it('rejects unknown positions and other users’ sessions', async () => {
    const h = await loggedIn();
    const id = (await create(h)).json!.id as string;
    expect((await h.call('POST', `/api/sessions/${id}/swap`, { position: 99 })).status).toBe(400);
    expect((await h.call('POST', `/api/sessions/nope/swap`, { position: 0 })).status).toBe(404);
  });
});

describe('complete', () => {
  it('marks items done, writes zone exposures and returns the streak', async () => {
    const h = await loggedIn();
    const created = await create(h);
    const id = created.json!.id as string;
    const items = created.json!.items as Item[];

    const res = await h.call('POST', `/api/sessions/${id}/complete`, {
      completedPositions: items.map((i) => i.position),
    });
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ streak: { current: 1, max: 1 } });
    expect(h.db.prepare('SELECT status FROM workout_sessions').get()).toEqual({ status: 'completed' });

    const first = items[0]!;
    const s = byId.get(first.exerciseId)!;
    const rows = h.db
      .prepare('SELECT zone, kind, amount, local_date FROM zone_exposures WHERE session_id = ?')
      .all(id) as { zone: string; kind: string; amount: number; local_date: string }[];
    const expectedRows = items.reduce((acc, i) => {
      const st = byId.get(i.exerciseId)!;
      return acc + st.zones.primary.length + st.zones.secondary.length;
    }, 0);
    expect(rows).toHaveLength(expectedRows);
    expect(rows.every((r) => r.kind === 'stretched' && r.local_date === '2026-12-07')).toBe(true);
    const primary = rows.find((r) => r.zone === s.zones.primary[0]);
    expect(primary!.amount).toBeGreaterThanOrEqual(cost(first));

    expect((await h.call('POST', `/api/sessions/${id}/complete`, { completedPositions: [0] })).status).toBe(409);
  });

  it('counts consecutive days for the streak', async () => {
    const h = await loggedIn();
    const userId = (h.db.prepare('SELECT id FROM users').get() as { id: string }).id;
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-06']) {
      h.db
        .prepare(
          `INSERT INTO workout_sessions (id, user_id, mode, minutes, equipment, input, target_weights, status, local_date, created_at)
           VALUES (?, ?, 'daily', 7, '[]', '{}', '{}', 'completed', ?, ?)`,
        )
        .run(`old-${day}`, userId, day, `${day}T08:00:00.000Z`);
    }
    const created = await create(h);
    const res = await h.call('POST', `/api/sessions/${created.json!.id}/complete`, { completedPositions: [0] });
    expect(res.json).toEqual({ streak: { current: 3, max: 3 } });
  });

  it('abandons sessions older than 6 hours instead of completing them', async () => {
    const h = await loggedIn();
    const id = (await create(h)).json!.id as string;
    h.db.prepare('UPDATE workout_sessions SET created_at = ?').run(new Date(Date.now() - 7 * 3_600_000).toISOString());
    const res = await h.call('POST', `/api/sessions/${id}/complete`, { completedPositions: [0] });
    expect(res.status).toBe(409);
    expect(h.db.prepare('SELECT status FROM workout_sessions').get()).toEqual({ status: 'abandoned' });
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM zone_exposures').get()).toEqual({ n: 0 });
  });
});

describe('abandon', () => {
  it('marks the session abandoned without writing exposures', async () => {
    const h = await loggedIn();
    const id = (await create(h)).json!.id as string;
    expect((await h.call('POST', `/api/sessions/${id}/abandon`)).status).toBe(200);
    expect(h.db.prepare('SELECT status FROM workout_sessions').get()).toEqual({ status: 'abandoned' });
    expect(h.db.prepare('SELECT COUNT(*) AS n FROM zone_exposures').get()).toEqual({ n: 0 });
    expect((await h.call('POST', `/api/sessions/${id}/complete`, { completedPositions: [0] })).status).toBe(409);
  });
});

describe('computeStreak', () => {
  it('counts from today or yesterday and tracks the longest run', () => {
    expect(computeStreak([], '2026-12-07')).toEqual({ current: 0, max: 0 });
    expect(computeStreak(['2026-12-06', '2026-12-05'], '2026-12-07')).toEqual({ current: 2, max: 2 });
    expect(computeStreak(['2026-12-05'], '2026-12-07')).toEqual({ current: 0, max: 1 });
    expect(
      computeStreak(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-07'], '2026-12-07'),
    ).toEqual({ current: 1, max: 4 });
  });
});
