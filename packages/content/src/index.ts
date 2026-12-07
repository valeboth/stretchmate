import gymAliasesJson from '../gym-aliases.json';
import gymExercisesJson from '../gym-exercises.json';
import stretchesJson from '../stretches.json';
import type { GymAlias, GymExercise } from './gym';
import type { Stretch } from './schema';

export * from './vocab';
export * from './zones';
export * from './activities';
export * from './mobilityTests';
export type { Stretch, Video } from './schema';
export type { GymAlias, GymExercise } from './gym';

// Validated at build time by scripts/validate-content.ts.
export const stretches = stretchesJson as Stretch[];
export const gymExercises = gymExercisesJson as GymExercise[];
export const gymAliases = gymAliasesJson as GymAlias[];
