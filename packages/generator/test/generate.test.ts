import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_IDS,
  EQUIPMENT,
  MINUTES,
  SENSITIVE_AREAS,
  ZONE_IDS,
  type Equipment,
  type Minutes,
  type Mode,
  type SensitiveArea,
} from '@stretchmate/content';
import { generateSession, type Catalog, type GenerateParams } from '../src';
import { createRng } from '../src/random';
import { cost } from '../src/selection';
import { emptyHistory, fixtureCatalog, realCatalog } from './helpers';

const MODES: Mode[] = ['daily', 'before', 'after', 'desk'];
const ALL_ZONES_INPUT = { zones: [...ZONE_IDS], gymExerciseIds: [], activities: [] };

function params(overrides: Partial<GenerateParams> & { catalog: Catalog }): GenerateParams {
  return {
    mode: 'daily',
    minutes: 7,
    equipment: [...EQUIPMENT],
    avoidAreas: [],
    history: emptyHistory(),
    latestTest: null,
    seed: 1,
    ...overrides,
  };
}

function randomSubset<T>(items: readonly T[], rng: () => number): T[] {
  return items.filter(() => rng() < 0.4);
}

describe('generateSession — constraints over 1,000 random sessions', () => {
  for (const [name, catalog] of [
    ['fixture', fixtureCatalog],
    ['real content', realCatalog],
  ] as const) {
    it(`respects equipment, avoided areas, kind/position rules and uniqueness (${name})`, () => {
      const rng = createRng(42);
      for (let i = 0; i < 1000; i++) {
        const mode = MODES[Math.floor(rng() * MODES.length)]!;
        const equipment: Equipment[] = randomSubset(EQUIPMENT, rng);
        const avoidAreas: SensitiveArea[] = randomSubset(SENSITIVE_AREAS, rng);
        const minutes = MINUTES[Math.floor(rng() * MINUTES.length)]!;
        const input = {
          zones: randomSubset(ZONE_IDS, rng),
          gymExerciseIds: randomSubset(fixtureCatalog.gymExercises.map((g) => g.id), rng),
          activities: randomSubset(ACTIVITY_IDS, rng),
        };
        const session = generateSession(
          params({ catalog, mode, minutes, equipment, avoidAreas, input, seed: i }),
        );

        const ids = session.items.map((item) => item.exerciseId);
        expect(new Set(ids).size).toBe(ids.length);
        for (const item of session.items) {
          const s = catalog.stretches.find((x) => x.id === item.exerciseId)!;
          expect(s.modes).toContain(mode);
          expect(s.equipment.every((e) => equipment.includes(e))).toBe(true);
          expect(s.stresses.some((a) => avoidAreas.includes(a))).toBe(false);
          if (mode === 'before') expect(s.kind).toBe('dynamic');
          if (mode === 'after') expect(s.kind).toBe('static');
          if (mode === 'desk') expect(['standing', 'chair']).toContain(s.position);
        }
        const total = session.items.reduce((acc, item) => acc + cost(item.durationSec, item.bilateral), 0);
        expect(session.totalSec).toBe(total);
      }
    });
  }
});

describe('generateSession — time budget', () => {
  const combos: [Mode, Minutes][] = [
    ...(['daily', 'before', 'after'] as const).flatMap((mode) => MINUTES.map((m) => [mode, m] as [Mode, Minutes])),
    ['desk', 3],
  ];

  for (const [mode, minutes] of combos) {
    it(`${mode} ${minutes} min stays within tolerance`, () => {
      const tolerance = minutes === 3 ? 20 : 30;
      for (let seed = 0; seed < 50; seed++) {
        const session = generateSession(
          params({ catalog: fixtureCatalog, mode, minutes, input: ALL_ZONES_INPUT, seed }),
        );
        expect(Math.abs(session.totalSec - minutes * 60)).toBeLessThanOrEqual(tolerance);
        expect(session.warnings).not.toContain('time_out_of_tolerance');
      }
    });
  }

  it('desk is always 3 minutes', () => {
    const session = generateSession(params({ catalog: fixtureCatalog, mode: 'desk', minutes: 15 }));
    expect(Math.abs(session.totalSec - 180)).toBeLessThanOrEqual(20);
  });

  it('shortens a static exercise when nothing else fits', () => {
    const catalog: Catalog = {
      gymExercises: [],
      stretches: [
        ...['a', 'b'].map((id) => ({
          ...fixtureCatalog.stretches[0]!,
          id: `long-${id}`,
          kind: 'static' as const,
          modes: ['daily' as const],
          zones: { primary: ['hips' as const], secondary: [] },
          equipment: [],
          stresses: [],
          bilateral: true,
          durationSec: 60 as const,
        })),
        {
          ...fixtureCatalog.stretches[0]!,
          id: 'medium',
          kind: 'static' as const,
          modes: ['daily' as const],
          zones: { primary: ['neck' as const], secondary: [] },
          equipment: [],
          stresses: [],
          bilateral: true,
          durationSec: 45 as const,
        },
      ],
    };
    // 3 min = 180 s: 120 + 90 overshoots; shortening one 60 s static per side to 30 s makes room.
    const session = generateSession(params({ catalog, minutes: 3 }));
    expect(Math.abs(session.totalSec - 180)).toBeLessThanOrEqual(20);
    expect(session.items.some((i) => i.durationSec < 60 && i.exerciseId.startsWith('long'))).toBe(true);
  });
});

describe('generateSession — determinism and ordering', () => {
  it('same seed gives the same session', () => {
    for (const mode of MODES) {
      const p = params({ catalog: fixtureCatalog, mode, input: ALL_ZONES_INPUT, seed: 1234 });
      expect(generateSession(p)).toEqual(generateSession(p));
    }
  });

  it('groups exercises standing → chair → floor', () => {
    const rank = { standing: 0, chair: 1, floor: 2 };
    for (let seed = 0; seed < 50; seed++) {
      const session = generateSession(params({ catalog: fixtureCatalog, minutes: 15, seed }));
      const ranks = session.items.map(
        (i) => rank[fixtureCatalog.stretches.find((s) => s.id === i.exerciseId)!.position],
      );
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    }
  });

  it('before starts with the highest-weight zone', () => {
    const session = generateSession(
      params({
        catalog: fixtureCatalog,
        mode: 'before',
        input: { zones: ['calves'], gymExerciseIds: [], activities: ['running'] },
      }),
    );
    const first = fixtureCatalog.stretches.find((s) => s.id === session.items[0]!.exerciseId)!;
    expect(first.zones.primary).toContain('calves');
  });
});

describe('generateSession — targets', () => {
  it('back workout example: after starts with lats and is static only', () => {
    const session = generateSession(
      params({
        catalog: fixtureCatalog,
        mode: 'after',
        input: { zones: [], gymExerciseIds: fixtureCatalog.gymExercises.map((g) => g.id), activities: [] },
      }),
    );
    const top = Object.entries(session.targetWeights).sort((a, b) => b[1] - a[1])[0]![0];
    expect(top).toBe('lats');
    const first = fixtureCatalog.stretches.find((s) => s.id === session.items[0]!.exerciseId)!;
    expect(first.zones.primary).toContain('lats');
    expect(first.kind).toBe('static');
  });

  it('before/after without targets returns no items and a warning', () => {
    const session = generateSession(params({ catalog: fixtureCatalog, mode: 'before' }));
    expect(session.items).toEqual([]);
    expect(session.warnings).toEqual(['no_targets']);
  });

  it('desk never targets quads, glutes or core', () => {
    const session = generateSession(params({ catalog: fixtureCatalog, mode: 'desk' }));
    for (const zone of ['quads', 'glutes', 'core'] as const) {
      expect(session.targetWeights[zone]).toBeUndefined();
    }
  });

  it('falls back to neighbour zones with a warning when targets have no candidates', () => {
    const catalog: Catalog = {
      ...fixtureCatalog,
      stretches: fixtureCatalog.stretches.filter((s) => !s.zones.primary.includes('calves')),
    };
    const session = generateSession(
      params({ catalog, mode: 'after', input: { zones: ['calves'], gymExerciseIds: [], activities: [] } }),
    );
    expect(session.items.length).toBeGreaterThan(0);
    expect(session.warnings).toContain('used_neighbor_zones');
  });

  it('weights daily zones by stretch debt, test score and recent training', () => {
    const fresh = generateSession(params({ catalog: fixtureCatalog })).targetWeights;
    expect(fresh.upper_back).toBeCloseTo(1.5 * 3);

    const history = {
      today: '2026-12-10',
      exposures: [
        { localDate: '2026-12-10', zone: 'neck' as const, kind: 'stretched' as const, amount: 30 },
        { localDate: '2026-12-09', zone: 'quads' as const, kind: 'trained' as const, amount: 2 },
      ],
      recentSessions: [],
    };
    const w = generateSession(
      params({ catalog: fixtureCatalog, history, latestTest: { deep_squat: 1 } }),
    ).targetWeights;
    expect(w.neck).toBeCloseTo(1.3 * 1);
    expect(w.quads).toBeCloseTo(1.0 * 3 * 1.5 * 1.3);
    expect(w.calves).toBeCloseTo(1.0 * 3 * 1.5);
  });
});
