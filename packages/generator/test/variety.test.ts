import { EQUIPMENT, stretches } from '@stretchmate/content';
import { describe, expect, it } from 'vitest';
import { generateSession, swapItem, type Exposure } from '../src';
import { addDays, emptyHistory, exposuresFor, realCatalog } from './helpers';

// Share of a day's exercises that already appeared in the previous seven sessions, over two weeks of 7-minute dailies.
function weeklyRepeatRate(window: number): number {
  let repeated = 0;
  let total = 0;
  for (let seed = 0; seed < 20; seed++) {
    const sessions: string[][] = [];
    const exposures: Exposure[] = [];
    let today = '2026-12-01';
    for (let day = 0; day < 14; day++) {
      const session = generateSession({
        mode: 'daily',
        minutes: 7,
        intensity: 'standard',
        equipment: [],
        avoidAreas: [],
        history: { today, exposures, recentSessions: sessions.slice(-window).reverse() },
        latestTest: null,
        seed: seed * 100 + day,
        catalog: realCatalog,
      });
      const ids = session.items.map((i) => i.exerciseId);
      if (sessions.length >= 7) {
        const lastWeek = new Set(sessions.slice(-7).flat());
        repeated += ids.filter((id) => lastWeek.has(id)).length;
        total += ids.length;
      }
      sessions.push(ids);
      exposures.push(...exposuresFor(session, realCatalog, today));
      today = addDays(today, 1);
    }
  }
  return repeated / total;
}

describe('variety across sessions', () => {
  it('looking back seven sessions repeats far less within a week than looking back three', () => {
    const seven = weeklyRepeatRate(7);
    expect(seven).toBeLessThan(0.6);
    expect(seven).toBeLessThan(weeklyRepeatRate(3) * 0.8);
  });
});

describe('"too hard" swap', () => {
  const byId = new Map(stretches.map((s) => [s.id, s]));

  it('always returns an easier exercise on a shared primary zone, or nothing', () => {
    let found = 0;
    for (let seed = 0; seed < 100; seed++) {
      const session = generateSession({
        mode: (['daily', 'before', 'after'] as const)[seed % 3]!,
        minutes: 15,
        intensity: 'standard',
        equipment: [...EQUIPMENT],
        input: { zones: ['hips', 'hamstrings', 'shoulders', 'calves'], gymExerciseIds: [], activities: [] },
        avoidAreas: [],
        history: emptyHistory(),
        latestTest: null,
        seed,
        catalog: realCatalog,
      });
      session.items.forEach((item, position) => {
        const old = byId.get(item.exerciseId)!;
        const next = swapItem({
          mode: (['daily', 'before', 'after'] as const)[seed % 3]!,
          equipment: [...EQUIPMENT],
          avoidAreas: [],
          intensity: 'standard',
          targetWeights: session.targetWeights,
          items: session.items,
          swappedOut: [],
          position,
          seed,
          catalog: realCatalog,
          easier: true,
        });
        if (old.difficulty === 1) expect(next).toBeNull();
        if (!next) return;
        found++;
        const s = byId.get(next.exerciseId)!;
        expect(s.difficulty).toBeLessThan(old.difficulty);
        expect(s.zones.primary.some((z) => old.zones.primary.includes(z))).toBe(true);
        expect(session.items.map((i) => i.exerciseId)).not.toContain(next.exerciseId);
      });
    }
    expect(found).toBeGreaterThan(20);
  });
});
