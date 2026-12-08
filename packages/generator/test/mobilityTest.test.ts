import { stretches, type MobilityResults, type ZoneId } from '@stretchmate/content';
import { describe, expect, it } from 'vitest';
import { generateSession, type Exposure } from '../src';
import { addDays, exposuresFor, realCatalog } from './helpers';

const byId = new Map(stretches.map((s) => [s.id, s]));
const GOOD: MobilityResults = { sit_and_reach: 3, shoulder_flexion: 3, deep_squat: 3, thoracic_rotation: 3, hip_flexors: 3 };

// Simulates four weeks of 7-minute daily sessions and counts how often each zone is a primary target.
function zoneFrequency(latestTest: MobilityResults | null, seed: number): Record<ZoneId, number> {
  const counts = {} as Record<ZoneId, number>;
  const exposures: Exposure[] = [];
  let today = '2026-12-01';
  for (let day = 0; day < 28; day++) {
    const session = generateSession({
      mode: 'daily',
      minutes: 7,
      intensity: 'standard',
      equipment: [],
      avoidAreas: [],
      history: { today, exposures, recentSessions: [] },
      latestTest,
      seed: seed * 1000 + day,
      catalog: realCatalog,
    });
    for (const item of session.items) {
      for (const z of byId.get(item.exerciseId)!.zones.primary) counts[z] = (counts[z] ?? 0) + 1;
    }
    exposures.push(...exposuresFor(session, realCatalog, today));
    today = addDays(today, 1);
  }
  return counts;
}

describe('mobility test results shape the daily', () => {
  it('a score of 1 at deep squat clearly increases calves and hips', () => {
    let base = 0;
    let weak = 0;
    for (let seed = 0; seed < 10; seed++) {
      const good = zoneFrequency(GOOD, seed);
      const poor = zoneFrequency({ ...GOOD, deep_squat: 1 }, seed);
      base += (good.calves ?? 0) + (good.hips ?? 0);
      weak += (poor.calves ?? 0) + (poor.hips ?? 0);
    }
    expect(weak / base).toBeGreaterThan(1.2);
  });

  it('a knee in the avoided areas removes every exercise that stresses the knee', () => {
    for (let seed = 0; seed < 200; seed++) {
      const session = generateSession({
        mode: (['daily', 'after', 'before', 'desk'] as const)[seed % 4]!,
        minutes: 15,
        intensity: 'standard',
        equipment: ['wall', 'chair', 'band', 'foam_roller', 'stick', 'bar', 'bench', 'yoga_block'],
        input: { zones: ['quads', 'hips', 'calves', 'glutes'], gymExerciseIds: [], activities: ['running'] },
        avoidAreas: ['knee'],
        history: { today: '2026-12-01', exposures: [], recentSessions: [] },
        latestTest: null,
        seed,
        catalog: realCatalog,
      });
      for (const item of session.items) expect(byId.get(item.exerciseId)!.stresses).not.toContain('knee');
    }
  });
});
