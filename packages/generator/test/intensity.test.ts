import { EQUIPMENT, MINUTES, ZONE_IDS, type Intensity, type ZoneId } from '@stretchmate/content';
import { describe, expect, it } from 'vitest';
import { generateSession, swapItem, type Exposure } from '../src';
import { addDays, emptyHistory, exposuresFor, fixtureCatalog, realCatalog } from './helpers';

const KIND: Record<Intensity, 'static' | 'dynamic' | undefined> = {
  calm: 'static',
  standard: undefined,
  dynamic: 'dynamic',
};

const base = {
  mode: 'daily' as const,
  equipment: [...EQUIPMENT],
  avoidAreas: [],
  history: emptyHistory(),
  latestTest: null,
};

describe('daily intensity', () => {
  for (const intensity of ['calm', 'standard', 'dynamic'] as const) {
    it(`${intensity}: respects the exercise kind and the time budget`, () => {
      for (const minutes of MINUTES) {
        for (let seed = 0; seed < 30; seed++) {
          const session = generateSession({ ...base, minutes, intensity, seed, catalog: fixtureCatalog });
          expect(Math.abs(session.totalSec - minutes * 60)).toBeLessThanOrEqual(minutes === 3 ? 20 : 30);
          const kind = KIND[intensity];
          if (!kind) continue;
          for (const item of session.items) {
            expect(fixtureCatalog.stretches.find((s) => s.id === item.exerciseId)!.kind).toBe(kind);
          }
        }
      }
    });
  }

  it('is ignored outside daily', () => {
    const kinds = new Set<string>();
    for (let seed = 0; seed < 50; seed++) {
      const session = generateSession({ ...base, mode: 'desk', minutes: 3, intensity: 'calm', seed, catalog: fixtureCatalog });
      session.items.forEach((i) => kinds.add(fixtureCatalog.stretches.find((s) => s.id === i.exerciseId)!.kind));
    }
    expect([...kinds].sort()).toEqual(['dynamic', 'static']);
  });

  it('swap keeps the intensity kind', () => {
    for (const intensity of ['calm', 'dynamic'] as const) {
      const session = generateSession({ ...base, minutes: 15, intensity, seed: 3, catalog: fixtureCatalog });
      const next = swapItem({
        mode: 'daily',
        equipment: [...EQUIPMENT],
        avoidAreas: [],
        intensity,
        targetWeights: session.targetWeights,
        items: session.items,
        swappedOut: [],
        position: 0,
        seed: 1,
        catalog: fixtureCatalog,
      })!;
      expect(fixtureCatalog.stretches.find((s) => s.id === next.exerciseId)!.kind).toBe(KIND[intensity]);
    }
  });

  for (const intensity of ['calm', 'dynamic'] as const) {
    it(`${intensity}, 7 min, real content: every zone is stretched within 10 days`, () => {
      for (let seed = 0; seed < 10; seed++) {
        const exposures: Exposure[] = [];
        const covered = new Set<ZoneId>();
        let today = '2026-12-01';
        let days = 0;
        while (covered.size < ZONE_IDS.length && days < 30) {
          days++;
          const session = generateSession({
            ...base,
            minutes: 7,
            intensity,
            history: { today, exposures, recentSessions: [] },
            seed: seed * 100 + days,
            catalog: realCatalog,
          });
          const todays = exposuresFor(session, realCatalog, today);
          exposures.push(...todays);
          todays.forEach((e) => covered.add(e.zone));
          today = addDays(today, 1);
        }
        expect(days).toBeLessThanOrEqual(10);
      }
    });
  }
});
