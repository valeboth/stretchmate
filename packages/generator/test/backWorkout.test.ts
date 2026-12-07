import { EQUIPMENT, gymExercises, stretches } from '@stretchmate/content';
import { describe, expect, it } from 'vitest';
import { generateSession } from '../src';
import { emptyHistory } from './helpers';

// The example from docs/ARCHITECTURE.md: lat pulldown, row, pullover, seated cable row, reverse fly, two biceps exercises.
const BACK_WORKOUT = [
  'Wide-Grip_Lat_Pulldown',
  'Bent_Over_Barbell_Row',
  'Straight-Arm_Dumbbell_Pullover',
  'Seated_Cable_Rows',
  'Reverse_Flyes',
  'Barbell_Curl',
  'Hammer_Curls',
];

describe('after a back and biceps workout (real content)', () => {
  const catalog = { stretches, gymExercises };

  it('uses known gym exercises', () => {
    for (const id of BACK_WORKOUT) expect(gymExercises.some((g) => g.id === id)).toBe(true);
  });

  it('starts with the highest-weight zone and contains only static exercises', () => {
    for (let seed = 0; seed < 30; seed++) {
      const session = generateSession({
        mode: 'after',
        minutes: 7,
        equipment: [...EQUIPMENT],
        input: { zones: [], gymExerciseIds: BACK_WORKOUT, activities: [] },
        avoidAreas: [],
        history: emptyHistory(),
        latestTest: null,
        seed,
        catalog,
      });
      const ranked = Object.entries(session.targetWeights).sort((a, b) => b[1] - a[1]);
      const top = ranked[0]![0];

      const items = session.items.map((i) => stretches.find((s) => s.id === i.exerciseId)!);
      expect(items.every((s) => s.kind === 'static')).toBe(true);
      expect(items[0]!.zones.primary).toContain(top);
    }
  });
});
