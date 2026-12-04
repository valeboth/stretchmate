export const ZONE_IDS = [
  'neck',
  'shoulders',
  'chest',
  'upper_back',
  'lats',
  'lower_back',
  'arms',
  'forearms',
  'core',
  'hips',
  'glutes',
  'quads',
  'hamstrings',
  'calves',
] as const;
export type ZoneId = (typeof ZONE_IDS)[number];

export type ZoneFace = 'front' | 'back' | 'both';

export type Zone = {
  id: ZoneId;
  posture: number;
  face: ZoneFace;
};

export const ZONES: readonly Zone[] = [
  { id: 'neck', posture: 1.3, face: 'both' },
  { id: 'shoulders', posture: 1.0, face: 'both' },
  { id: 'chest', posture: 1.3, face: 'front' },
  { id: 'upper_back', posture: 1.5, face: 'back' },
  { id: 'lats', posture: 1.0, face: 'back' },
  { id: 'lower_back', posture: 1.2, face: 'back' },
  { id: 'arms', posture: 1.0, face: 'both' },
  { id: 'forearms', posture: 1.0, face: 'front' },
  { id: 'core', posture: 1.0, face: 'front' },
  { id: 'hips', posture: 1.5, face: 'front' },
  { id: 'glutes', posture: 1.0, face: 'back' },
  { id: 'quads', posture: 1.0, face: 'front' },
  { id: 'hamstrings', posture: 1.2, face: 'back' },
  { id: 'calves', posture: 1.0, face: 'back' },
];

export const ZONE_NEIGHBORS: Readonly<Record<ZoneId, readonly ZoneId[]>> = {
  neck: ['shoulders', 'upper_back'],
  shoulders: ['neck', 'chest', 'upper_back', 'arms', 'lats'],
  chest: ['shoulders', 'arms'],
  upper_back: ['neck', 'shoulders', 'lats'],
  lats: ['upper_back', 'shoulders', 'lower_back'],
  lower_back: ['lats', 'core', 'glutes', 'hamstrings'],
  arms: ['shoulders', 'forearms', 'chest'],
  forearms: ['arms'],
  core: ['lower_back', 'hips'],
  hips: ['quads', 'glutes', 'core'],
  glutes: ['hips', 'hamstrings', 'lower_back'],
  quads: ['hips', 'calves'],
  hamstrings: ['glutes', 'calves', 'lower_back'],
  calves: ['hamstrings', 'quads'],
};

export const DESK_EXCLUDED_ZONES: readonly ZoneId[] = ['quads', 'glutes', 'core'];
