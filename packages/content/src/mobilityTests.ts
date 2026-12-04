import type { ZoneId } from './zones';

export const MOBILITY_TEST_IDS = [
  'sit_and_reach',
  'shoulder_flexion',
  'deep_squat',
  'thoracic_rotation',
  'hip_flexors',
] as const;
export type MobilityTestId = (typeof MOBILITY_TEST_IDS)[number];

export type MobilityScore = 1 | 2 | 3;
export type MobilityResults = Partial<Record<MobilityTestId, MobilityScore>>;

export const MOBILITY_TEST_ZONES: Readonly<Record<MobilityTestId, readonly ZoneId[]>> = {
  sit_and_reach: ['hamstrings', 'lower_back', 'calves'],
  shoulder_flexion: ['shoulders', 'lats', 'upper_back', 'chest'],
  deep_squat: ['calves', 'hips', 'glutes', 'quads'],
  thoracic_rotation: ['upper_back', 'core'],
  hip_flexors: ['hips', 'quads'],
};
