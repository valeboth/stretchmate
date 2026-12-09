import type { Equipment, Intensity, Kind, Mode, SensitiveArea, Stretch, ZoneId } from '@stretchmate/content';
import type { Rng } from './random';
import type { ZoneWeights } from './types';

const SECONDARY_SCORE_FACTOR = 0.5;
// Exercises from the last two sessions are strongly discouraged; older ones (up to seven back) mildly.
const PENALTY_LAST_TWO = 1.5;
const PENALTY_OLDER = 0.75;
const LAST_TWO = 2;
const JITTER = 0.15;
const DECAY_PRIMARY = 0.4;
const DECAY_SECONDARY = 0.7;

export function cost(durationSec: number, bilateral: boolean): number {
  return bilateral ? durationSec * 2 : durationSec;
}

function requiredKind(mode: Mode, intensity: Intensity | undefined): Kind | undefined {
  if (mode === 'before') return 'dynamic';
  if (mode === 'after') return 'static';
  if (mode === 'daily' && intensity === 'calm') return 'static';
  if (mode === 'daily' && intensity === 'dynamic') return 'dynamic';
  return undefined;
}

export function filterPool(
  stretches: readonly Stretch[],
  mode: Mode,
  equipment: readonly Equipment[],
  avoidAreas: readonly SensitiveArea[],
  intensity?: Intensity,
): Stretch[] {
  const kind = requiredKind(mode, intensity);
  return stretches.filter(
    (s) =>
      s.modes.includes(mode) &&
      s.equipment.every((e) => equipment.includes(e)) &&
      !s.stresses.some((a) => avoidAreas.includes(a)) &&
      (mode !== 'desk' || s.position !== 'floor') &&
      (kind === undefined || s.kind === kind),
  );
}

// recentSessions[0] is the most recent session.
export function recentPenalties(recentSessions: readonly (readonly string[])[]): Map<string, number> {
  const penalties = new Map<string, number>();
  recentSessions.forEach((ids, i) => {
    const penalty = i < LAST_TWO ? PENALTY_LAST_TWO : PENALTY_OLDER;
    for (const id of ids) penalties.set(id, Math.max(penalties.get(id) ?? 0, penalty));
  });
  return penalties;
}

export function rankedZones(weights: ZoneWeights): ZoneId[] {
  return (Object.entries(weights) as [ZoneId, number][])
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([zone]) => zone);
}

export function pickBest(
  candidates: readonly Stretch[],
  remaining: ZoneWeights,
  recent: ReadonlyMap<string, number>,
  rng: Rng,
): Stretch | undefined {
  let best: Stretch | undefined;
  let bestScore = -Infinity;
  for (const s of candidates) {
    const sum = (zones: readonly ZoneId[]) => zones.reduce((acc, z) => acc + (remaining[z] ?? 0), 0);
    const score =
      sum(s.zones.primary) +
      SECONDARY_SCORE_FACTOR * sum(s.zones.secondary) -
      (recent.get(s.id) ?? 0) +
      (rng() * 2 - 1) * JITTER;
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

export function decay(remaining: ZoneWeights, stretch: Stretch): void {
  for (const z of stretch.zones.primary) if (remaining[z] !== undefined) remaining[z] *= DECAY_PRIMARY;
  for (const z of stretch.zones.secondary) if (remaining[z] !== undefined) remaining[z] *= DECAY_SECONDARY;
}

export function forZonesOf(stretch: Stretch, targetWeights: ZoneWeights, fallback: ZoneId): ZoneId[] {
  const targeted = stretch.zones.primary.filter((z) => (targetWeights[z] ?? 0) > 0);
  return targeted.length > 0 ? targeted : [fallback];
}
