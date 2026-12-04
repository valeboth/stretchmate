import { describe, expect, it } from 'vitest';
import { EQUIPMENT, ZONE_IDS, type Mode } from '@stretchmate/content';
import { generateSession, swapItem, type SessionItem } from '../src';
import { cost } from '../src/selection';
import { emptyHistory, fixtureCatalog } from './helpers';

const input = { zones: [...ZONE_IDS], gymExerciseIds: [], activities: [] };
const find = (id: string) => fixtureCatalog.stretches.find((s) => s.id === id)!;

function session(mode: Mode, seed = 7) {
  return generateSession({
    mode,
    minutes: 15,
    equipment: [...EQUIPMENT],
    input,
    avoidAreas: [],
    history: emptyHistory(),
    latestTest: null,
    seed,
    catalog: fixtureCatalog,
  });
}

describe('swapItem', () => {
  for (const mode of ['before', 'after', 'desk', 'daily'] as const) {
    it(`${mode}: never repeats exercises and keeps cost within 30 s`, () => {
      const generated = session(mode);
      let items: SessionItem[] = generated.items;
      const swappedOut: string[] = [];

      for (let round = 0; round < 10; round++) {
        const position = round % items.length;
        const old = items[position]!;
        const next = swapItem({
          mode,
          equipment: [...EQUIPMENT],
          avoidAreas: [],
          targetWeights: generated.targetWeights,
          items,
          swappedOut,
          position,
          seed: round,
          catalog: fixtureCatalog,
        });
        if (!next) break;

        expect(items.map((i) => i.exerciseId)).not.toContain(next.exerciseId);
        expect(swappedOut).not.toContain(next.exerciseId);
        expect(Math.abs(cost(next.durationSec, next.bilateral) - cost(old.durationSec, old.bilateral))).toBeLessThanOrEqual(30);
        if (mode !== 'daily') {
          const shared = find(next.exerciseId).zones.primary.some((z) => find(old.exerciseId).zones.primary.includes(z));
          expect(shared).toBe(true);
        }
        swappedOut.push(old.exerciseId);
        items = items.map((item, i) => (i === position ? next : item));
      }
    });
  }

  it('daily picks from the zone with the highest remaining weight', () => {
    const generated = session('daily');
    const next = swapItem({
      mode: 'daily',
      equipment: [...EQUIPMENT],
      avoidAreas: [],
      targetWeights: generated.targetWeights,
      items: generated.items,
      swappedOut: [],
      position: 0,
      seed: 1,
      catalog: fixtureCatalog,
    })!;
    const usedPrimaries = new Set(
      generated.items.slice(1).flatMap((i) => find(i.exerciseId).zones.primary),
    );
    const untouched = find(next.exerciseId).zones.primary.some((z) => !usedPrimaries.has(z));
    expect(untouched).toBe(true);
  });

  it('returns null when there is no alternative', () => {
    const only = fixtureCatalog.stretches.filter((s) => s.zones.primary.includes('neck') && s.kind === 'static');
    const catalog = { ...fixtureCatalog, stretches: only };
    const items: SessionItem[] = only.map((s) => ({
      exerciseId: s.id,
      durationSec: s.durationSec,
      bilateral: s.bilateral,
      forZones: ['neck'],
    }));
    const next = swapItem({
      mode: 'after',
      equipment: [...EQUIPMENT],
      avoidAreas: [],
      targetWeights: { neck: 3 },
      items,
      swappedOut: [],
      position: 0,
      seed: 1,
      catalog,
    });
    expect(next).toBeNull();
  });
});
