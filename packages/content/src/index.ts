import stretchesJson from '../stretches.json';
import type { Stretch } from './schema';

export * from './vocab';
export * from './zones';
export * from './activities';
export * from './mobilityTests';
export type { Stretch, Video } from './schema';
export type { GymExercise } from './gym';

// Validated at build time by scripts/validate-content.ts.
export const stretches = stretchesJson as Stretch[];
