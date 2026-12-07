export const MODES = ['daily', 'before', 'after', 'desk'] as const;
export type Mode = (typeof MODES)[number];

export const MINUTES = [3, 7, 15] as const;
export type Minutes = (typeof MINUTES)[number];

export const INTENSITIES = ['calm', 'standard', 'dynamic'] as const;
export type Intensity = (typeof INTENSITIES)[number];

export const KINDS = ['dynamic', 'static'] as const;
export type Kind = (typeof KINDS)[number];

export const POSITIONS = ['standing', 'chair', 'floor'] as const;
export type Position = (typeof POSITIONS)[number];

export const EQUIPMENT = [
  'wall',
  'chair',
  'foam_roller',
  'band',
  'yoga_block',
  'stick',
  'bar',
  'bench',
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const DESK_EQUIPMENT: readonly Equipment[] = ['wall', 'chair'];

export const SENSITIVE_AREAS = [
  'knee',
  'lower_back',
  'shoulder',
  'wrist',
  'neck',
  'hip',
  'ankle',
] as const;
export type SensitiveArea = (typeof SENSITIVE_AREAS)[number];

export const DURATIONS = [30, 45, 60] as const;
export type DurationSec = (typeof DURATIONS)[number];
