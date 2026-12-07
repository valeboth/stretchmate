import type { Equipment, Intensity, Kind, Mode, SensitiveArea, Stretch, ZoneId } from '@stretchmate/content';
import type { Rng } from './random';
import type { ZoneWeights } from './types';

const SECONDARY_SCORE_FACTOR = 0.5;
const RECENT_PENALTY = 1.0;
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

export function rankedZones(weights: ZoneWeights): ZoneId[] {
  return (Object.entries(weights) as [ZoneId, number][])
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([zone]) => zone);
}

export function pickBest(
  candidates: readonly Stretch[],
  remaining: ZoneWeights,
  recent: ReadonlySet<string>,
  rng: Rng,
): Stretch | undefined {
  let best: Stretch | undefined;
  let bestScore = -Infinity;
  for (const s of candidates) {
    const sum = (zones: readonly ZoneId[]) => zones.reduce((acc, z) => acc + (remaining[z] ?? 0), 0);
    const score =
      sum(s.zones.primary) +
      SECONDARY_SCORE_FACTOR * sum(s.zones.secondary) -
      (recent.has(s.id) ? RECENT_PENALTY : 0) +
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
