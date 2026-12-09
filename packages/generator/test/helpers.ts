import {
  DURATIONS,
  EQUIPMENT,
  SENSITIVE_AREAS,
  ZONE_IDS,
  ZONE_NEIGHBORS,
  stretches,
  type Equipment,
  type Kind,
  type Mode,
  type Position,
  type Stretch,
} from '@stretchmate/content';
import type { Catalog, Exposure, GeneratedSession, History } from '../src';
import { addDays } from '../src/dates';
import { cost } from '../src/selection';

export const realCatalog: Catalog = { stretches, gymExercises: [] };

function fixtureStretch(index: number, zone: (typeof ZONE_IDS)[number], kind: Kind, position: Position): Stretch {
  const modes: Mode[] = ['daily', kind === 'dynamic' ? 'before' : 'after'];
  if (position !== 'floor') modes.push('desk');
  const equipment: Equipment[] = index % 4 === 0 ? [EQUIPMENT[index % EQUIPMENT.length]!] : [];
  return {
    id: `fx-${zone}-${kind}-${position}`,
    name: { ro: `${zone} ${kind}`, en: `${zone} ${kind}` },
    kind,
    modes,
    zones: { primary: [zone], secondary: [ZONE_NEIGHBORS[zone][0]!] },
    stresses: index % 3 === 0 ? [SENSITIVE_AREAS[index % SENSITIVE_AREAS.length]!] : [],
    equipment,
    bilateral: index % 2 === 0,
    position,
    durationSec: DURATIONS[index % DURATIONS.length]!,
    difficulty: 1,
    steps: ['step'],
    cues: [],
    feel: "test",
    video: null,
  };
}

const FIXTURE_SHAPES: [Kind, Position][] = [
  ['static', 'standing'],
  ['static', 'chair'],
  ['static', 'floor'],
  ['dynamic', 'standing'],
  ['dynamic', 'floor'],
];

export const fixtureCatalog: Catalog = {
  stretches: ZONE_IDS.flatMap((zone, z) =>
    FIXTURE_SHAPES.map(([kind, position], k) => fixtureStretch(z * FIXTURE_SHAPES.length + k, zone, kind, position)),
  ),
  gymExercises: [
    { id: 'lat-pulldown', name: 'Lat pulldown', primary: ['lats'], secondary: ['arms', 'upper_back'] },
    { id: 'seated-cable-row', name: 'Seated cable row', primary: ['upper_back', 'lats'], secondary: ['arms'] },
    { id: 'bent-over-row', name: 'Bent-over row', primary: ['upper_back', 'lats'], secondary: ['arms'] },
    { id: 'pullover', name: 'Pullover', primary: ['lats'], secondary: ['chest'] },
    { id: 'reverse-fly', name: 'Reverse fly', primary: ['shoulders'], secondary: ['upper_back'] },
    { id: 'biceps-curl', name: 'Biceps curl', primary: ['arms'], secondary: ['forearms'] },
    { id: 'hammer-curl', name: 'Hammer curl', primary: ['arms'], secondary: ['forearms'] },
  ],
};

export const emptyHistory = (today = '2026-12-01'): History => ({ today, exposures: [], recentSessions: [] });

export function exposuresFor(session: GeneratedSession, catalog: Catalog, localDate: string): Exposure[] {
  return session.items.flatMap((item) => {
    const s = catalog.stretches.find((x) => x.id === item.exerciseId)!;
    const amount = cost(item.durationSec, item.bilateral);
    return [
      ...s.zones.primary.map((zone) => ({ localDate, zone, kind: 'stretched' as const, amount })),
      ...s.zones.secondary.map((zone) => ({ localDate, zone, kind: 'stretched' as const, amount: amount / 2 })),
    ];
  });
}

export { addDays };
