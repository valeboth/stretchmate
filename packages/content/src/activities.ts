import type { ZoneId } from './zones';

export const ACTIVITY_IDS = ['running', 'cycling', 'swimming'] as const;
export type ActivityId = (typeof ACTIVITY_IDS)[number];

export const ACTIVITY_WEIGHTS: Readonly<Record<ActivityId, Partial<Record<ZoneId, number>>>> = {
  running: { calves: 2, hamstrings: 2, hips: 2, quads: 1.5, glutes: 1.5, lower_back: 0.5 },
  cycling: {
    quads: 2,
    hips: 2,
    hamstrings: 1.5,
    glutes: 1,
    lower_back: 1,
    neck: 0.5,
    upper_back: 0.5,
  },
  swimming: { shoulders: 2, lats: 2, chest: 1.5, upper_back: 1, neck: 0.5, hips: 0.5 },
};
