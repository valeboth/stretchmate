import type { ZoneId } from './zones';

export type GymExercise = {
  id: string;
  name: string;
  primary: ZoneId[];
  secondary: ZoneId[];
};
