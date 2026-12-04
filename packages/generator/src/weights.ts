import {
  ACTIVITY_WEIGHTS,
  DESK_EXCLUDED_ZONES,
  MOBILITY_TEST_IDS,
  MOBILITY_TEST_ZONES,
  ZONES,
  type MobilityResults,
  type Mode,
  type ZoneId,
} from '@stretchmate/content';
import { daysBetween } from './dates';
import type { Catalog, History, TargetInput, ZoneWeights } from './types';

const MANNEQUIN_WEIGHT = 3;
const GYM_PRIMARY_WEIGHT = 2;
const GYM_SECONDARY_WEIGHT = 1;
const MAX_DEBT_DAYS = 7;
const TRAINED_WINDOW_DAYS = 2;
const TRAINED_MULTIPLIER = 1.3;
const TEST_MULTIPLIER = { 1: 1.5, 2: 1.2, 3: 1.0 } as const;

export function computeTargetWeights(params: {
  mode: Mode;
  input?: TargetInput;
  history: History;
  latestTest: MobilityResults | null;
  catalog: Catalog;
}): ZoneWeights {
  if (params.mode === 'before' || params.mode === 'after') {
    return targetedWeights(params.input, params.catalog);
  }
  return historyWeights(params.mode, params.history, params.latestTest);
}

function targetedWeights(input: TargetInput | undefined, catalog: Catalog): ZoneWeights {
  const weights: ZoneWeights = {};
  const add = (zone: ZoneId, value: number) => {
    weights[zone] = (weights[zone] ?? 0) + value;
  };
  if (!input) return weights;

  for (const zone of new Set(input.zones)) add(zone, MANNEQUIN_WEIGHT);
  for (const id of input.gymExerciseIds) {
    const exercise = catalog.gymExercises.find((g) => g.id === id);
    if (!exercise) continue;
    for (const zone of exercise.primary) add(zone, GYM_PRIMARY_WEIGHT);
    for (const zone of exercise.secondary) add(zone, GYM_SECONDARY_WEIGHT);
  }
  for (const activity of new Set(input.activities)) {
    for (const [zone, value] of Object.entries(ACTIVITY_WEIGHTS[activity])) {
      add(zone as ZoneId, value);
    }
  }
  return weights;
}

function historyWeights(mode: Mode, history: History, latestTest: MobilityResults | null): ZoneWeights {
  const weights: ZoneWeights = {};
  for (const zone of ZONES) {
    if (mode === 'desk' && DESK_EXCLUDED_ZONES.includes(zone.id)) continue;
    weights[zone.id] =
      zone.posture * debt(zone.id, history) * testFactor(zone.id, latestTest) * trainedFactor(zone.id, history);
  }
  return weights;
}

function debt(zone: ZoneId, history: History): number {
  let days = MAX_DEBT_DAYS;
  for (const e of history.exposures) {
    if (e.zone !== zone || e.kind !== 'stretched') continue;
    const ago = daysBetween(e.localDate, history.today);
    if (ago >= 0) days = Math.min(days, ago);
  }
  return 1 + (2 * days) / MAX_DEBT_DAYS;
}

function testFactor(zone: ZoneId, latestTest: MobilityResults | null): number {
  if (!latestTest) return 1;
  let worst: 1 | 2 | 3 = 3;
  for (const test of MOBILITY_TEST_IDS) {
    const score = latestTest[test];
    if (score !== undefined && MOBILITY_TEST_ZONES[test].includes(zone) && score < worst) worst = score;
  }
  return TEST_MULTIPLIER[worst];
}

function trainedFactor(zone: ZoneId, history: History): number {
  const trainedRecently = history.exposures.some((e) => {
    if (e.zone !== zone || e.kind !== 'trained') return false;
    const ago = daysBetween(e.localDate, history.today);
    return ago >= 0 && ago < TRAINED_WINDOW_DAYS;
  });
  return trainedRecently ? TRAINED_MULTIPLIER : 1;
}
