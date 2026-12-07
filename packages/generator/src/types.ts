import type {
  ActivityId,
  DurationSec,
  Equipment,
  Intensity,
  GymExercise,
  Minutes,
  MobilityResults,
  Mode,
  SensitiveArea,
  Stretch,
  ZoneId,
} from '@stretchmate/content';

export type ZoneWeights = Partial<Record<ZoneId, number>>;

export type Exposure = {
  localDate: string;
  zone: ZoneId;
  kind: 'stretched' | 'trained';
  amount: number;
};

export type History = {
  today: string;
  exposures: readonly Exposure[];
  recentSessions: readonly (readonly string[])[];
};

export type TargetInput = {
  zones: ZoneId[];
  gymExerciseIds: string[];
  activities: ActivityId[];
};

export type Catalog = {
  stretches: readonly Stretch[];
  gymExercises: readonly GymExercise[];
};

export type GenerateParams = {
  mode: Mode;
  minutes: Minutes;
  equipment: readonly Equipment[];
  input?: TargetInput;
  avoidAreas: readonly SensitiveArea[];
  intensity?: Intensity;
  history: History;
  latestTest: MobilityResults | null;
  seed: number;
  catalog: Catalog;
};

export type SessionItem = {
  exerciseId: string;
  durationSec: DurationSec;
  bilateral: boolean;
  forZones: ZoneId[];
};

export type GenerationWarning = 'no_targets' | 'used_neighbor_zones' | 'time_out_of_tolerance';

export type GeneratedSession = {
  items: SessionItem[];
  totalSec: number;
  warnings: GenerationWarning[];
  targetWeights: ZoneWeights;
};
