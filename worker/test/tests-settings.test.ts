import { stretches } from '@stretchmate/content';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setup } from './harness';

afterEach(() => {
  vi.unstubAllGlobals();
});

const byId = new Map(stretches.map((s) => [s.id, s]));
const allScores = { sit_and_reach: 2, shoulder_flexion: 3, deep_squat: 1, thoracic_rotation: 2, hip_flexors: 3 };

async function loggedIn() {
  const h = setup({ ADMIN_EMAIL: 'vale@example.com' });
  await h.call('POST', '/api/auth/signup', {
    email: 'vale@example.com',
    displayName: 'Vale',
    password: 'parola-lunga-1',
    turnstileToken: 't',
  });
  await h.call('POST', '/api/auth/login', { email: 'vale@example.com', password: 'parola-lunga-1' });
  const userId = (h.db.prepare('SELECT id FROM users').get() as { id: string }).id;
  return Object.assign(h, { userId });
}

const completedOn = (h: Awaited<ReturnType<typeof loggedIn>>, date: string) =>
  h.db
    .prepare(
      `INSERT INTO workout_sessions (id, user_id, mode, minutes, equipment, input, target_weights, status, local_date, created_at)
       VALUES (?, ?, 'daily', 7, '[]', '{}', '{}', 'completed', ?, ?)`,
    )
    .run(`s-${date}`, h.userId, date, `${date}T08:00:00.000Z`);

describe('mobility tests API', () => {
  it('saves a full test and lists tests newest first', async () => {
    const h = await loggedIn();
    const res = await h.call('POST', '/api/tests', { results: allScores });
    expect(res.status).toBe(201);
    await h.call('POST', '/api/tests', { results: { ...allScores, deep_squat: 2 } });
    const list = (await h.call('GET', '/api/tests')).json!.tests as { results: Record<string, number> }[];
    expect(list).toHaveLength(2);
    expect(list[0]!.results.deep_squat).toBe(2);
  });

  it('rejects incomplete or out-of-range results', async () => {
    const h = await loggedIn();
    const { deep_squat: _omit, ...partial } = allScores;
    expect((await h.call('POST', '/api/tests', { results: partial })).status).toBe(400);
    expect((await h.call('POST', '/api/tests', { results: { ...allScores, deep_squat: 4 } })).status).toBe(400);
    expect((await h.call('POST', '/api/tests', { results: { ...allScores, extra: 1 } })).status).toBe(400);
  });

  it('is due after a week of training without a test, then 28 days after the last test', async () => {
    const h = await loggedIn();
    const due = async (date: string) => (await h.call('GET', `/api/me?localDate=${date}`)).json!.testDue;
    expect(await due('2026-12-08')).toBe(false);
    completedOn(h, '2026-12-03');
    expect(await due('2026-12-08')).toBe(false);
    expect(await due('2026-12-10')).toBe(true);

    h.db
      .prepare('INSERT INTO mobility_tests (id, user_id, taken_at, results) VALUES (?, ?, ?, ?)')
      .run('t1', h.userId, '2026-12-10T09:00:00.000Z', JSON.stringify(allScores));
    expect(await due('2026-12-11')).toBe(false);
    expect(await due('2027-01-06')).toBe(false);
    expect(await due('2027-01-07')).toBe(true);
  });

  it('feeds the latest test into the generator', async () => {
    const h = await loggedIn();
    await h.call('POST', '/api/tests', { results: { ...allScores, deep_squat: 1 } });
    const res = await h.call('POST', '/api/sessions', {
      mode: 'daily',
      minutes: 7,
      intensity: 'standard',
      equipment: [],
      localDate: '2026-12-08',
      tz: 'Europe/Bucharest',
    });
    expect(res.status).toBe(201);
    const weights = JSON.parse(
      (h.db.prepare('SELECT target_weights FROM workout_sessions').get() as { target_weights: string }).target_weights,
    ) as Record<string, number>;
    expect(weights.calves).toBeCloseTo(1.0 * 3 * 1.5);
    expect(weights.neck).toBeCloseTo(1.3 * 3);
  });
});

describe('settings', () => {
  it('stores avoided areas with the date they started, and the generator respects them', async () => {
    const h = await loggedIn();
    const res = await h.call('PUT', '/api/settings', { avoidAreas: ['knee', 'neck'], localDate: '2026-12-01' });
    expect(res.json).toMatchObject({ avoidAreas: ['knee', 'neck'] });
    expect(h.db.prepare('SELECT avoid_since FROM user_settings').get()).toEqual({
      avoid_since: JSON.stringify({ knee: '2026-12-01', neck: '2026-12-01' }),
    });

    await h.call('PUT', '/api/settings', { avoidAreas: ['knee', 'wrist'], localDate: '2026-12-05' });
    expect(JSON.parse((h.db.prepare('SELECT avoid_since FROM user_settings').get() as { avoid_since: string }).avoid_since)).toEqual({
      knee: '2026-12-01',
      wrist: '2026-12-05',
    });

    for (let i = 0; i < 10; i++) {
      const s = await h.call('POST', '/api/sessions', {
        mode: 'daily',
        minutes: 15,
        intensity: 'standard',
        equipment: ['wall', 'chair', 'band', 'foam_roller', 'stick', 'bar', 'bench', 'yoga_block'],
        localDate: '2026-12-08',
        tz: 'Europe/Bucharest',
      });
      for (const item of s.json!.items as { exerciseId: string }[]) {
        expect(byId.get(item.exerciseId)!.stresses).not.toContain('knee');
        expect(byId.get(item.exerciseId)!.stresses).not.toContain('wrist');
      }
    }
  });

  it('asks about an area avoided for 14+ days; confirming resets the clock, removing drops it', async () => {
    const h = await loggedIn();
    await h.call('PUT', '/api/settings', { avoidAreas: ['knee'], localDate: '2026-12-01' });
    const ask = async (date: string) => (await h.call('GET', `/api/me?localDate=${date}`)).json!.avoidToConfirm;
    expect(await ask('2026-12-14')).toBeNull();
    expect(await ask('2026-12-15')).toBe('knee');

    await h.call('PUT', '/api/settings', { confirmAvoid: ['knee'], localDate: '2026-12-15' });
    expect(await ask('2026-12-20')).toBeNull();
    expect(await ask('2026-12-29')).toBe('knee');

    await h.call('PUT', '/api/settings', { avoidAreas: [], localDate: '2026-12-29' });
    expect(await ask('2026-12-29')).toBeNull();
    expect((await h.call('GET', '/api/me')).json!.settings).toMatchObject({ avoidAreas: [] });
  });

  it('records the disclaimer acceptance once and validates input', async () => {
    const h = await loggedIn();
    const first = await h.call('PUT', '/api/settings', { acceptDisclaimer: true });
    const at = first.json!.disclaimerAcceptedAt as string;
    expect(at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const again = await h.call('PUT', '/api/settings', { acceptDisclaimer: true });
    expect(again.json!.disclaimerAcceptedAt).toBe(at);
    expect((await h.call('PUT', '/api/settings', { avoidAreas: ['elbow'] })).status).toBe(400);
  });
});
