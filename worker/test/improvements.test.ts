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
  await h.call('POST', '/api/auth/signup', { email: 'vale@example.com', displayName: 'Vale', password: 'parola-lunga-1', turnstileToken: 't' });
  await h.call('POST', '/api/auth/login', { email: 'vale@example.com', password: 'parola-lunga-1' });
  return h;
}

const daily = (h: Awaited<ReturnType<typeof loggedIn>>, localDate: string) =>
  h.call('POST', '/api/sessions', {
    mode: 'daily',
    minutes: 7,
    intensity: 'standard',
    equipment: ['wall', 'chair', 'band', 'foam_roller', 'stick', 'bar', 'bench', 'yoga_block'],
    localDate,
    tz: 'Europe/Bucharest',
  });

describe('week stats', () => {
  it('counts active days and worked minutes from Monday to today', async () => {
    const h = await loggedIn();
    let expectedSec = 0;
    for (const date of ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-08']) {
      const s = await daily(h, date);
      const items = s.json!.items as Item[];
      await h.call('POST', `/api/sessions/${s.json!.id}/complete`, { completedPositions: items.map((i) => i.position) });
      if (date >= '2026-12-07') expectedSec += items.reduce((a, i) => a + (i.bilateral ? 2 : 1) * i.durationSec, 0);
    }
    // 2026-12-09 is a Wednesday: the week starts on Monday 2026-12-07, so Sunday the 6th is excluded.
    const week = (await h.call('GET', '/api/me?localDate=2026-12-09')).json!.week;
    expect(week).toEqual({ activeDays: 2, minutes: Math.round(expectedSec / 60) });
  });
});

describe('"too hard" swap', () => {
  it('returns an easier exercise on a shared zone, or 409 when none exists', async () => {
    const h = await loggedIn();
    let easierSeen = 0;
    for (let n = 0; n < 15; n++) {
      const s = await daily(h, '2026-12-08');
      for (const item of s.json!.items as Item[]) {
        const old = byId.get(item.exerciseId)!;
        const res = await h.call('POST', `/api/sessions/${s.json!.id}/swap`, { position: item.position, easier: true });
        if (old.difficulty === 1) {
          expect(res.status).toBe(409);
          continue;
        }
        if (res.status === 409) continue;
        const next = byId.get((res.json!.item as Item).exerciseId)!;
        expect(next.difficulty).toBeLessThan(old.difficulty);
        expect(next.zones.primary.some((z) => old.zones.primary.includes(z))).toBe(true);
        easierSeen++;
      }
    }
    expect(easierSeen).toBeGreaterThan(0);
  });
});
