import { DURATIONS, type DurationSec, type Equipment, type Intensity, type Mode, type SensitiveArea, type Stretch } from '@stretchmate/content';
import { createRng } from './random';
import { cost, decay, filterPool, forZonesOf, pickBest, rankedZones } from './selection';
import type { Catalog, SessionItem, ZoneWeights } from './types';

const MAX_COST_DIFF_SEC = 30;

export type SwapParams = {
  mode: Mode;
  equipment: readonly Equipment[];
  avoidAreas: readonly SensitiveArea[];
  intensity?: Intensity;
  targetWeights: ZoneWeights;
  items: readonly SessionItem[];
  swappedOut: readonly string[];
  position: number;
  seed: number;
  catalog: Catalog;
  // Only replacements with a lower difficulty on a shared primary zone (the "too hard" button).
  easier?: boolean;
};

export function swapItem(params: SwapParams): SessionItem | null {
  const current = params.items[params.position];
  const byId = new Map(params.catalog.stretches.map((s) => [s.id, s]));
  const old = current && byId.get(current.exerciseId);
  if (!current || !old) return null;

  const excluded = new Set([...params.items.map((i) => i.exerciseId), ...params.swappedOut]);
  const oldCost = cost(current.durationSec, current.bilateral);
  const pool = filterPool(params.catalog.stretches, params.mode, params.equipment, params.avoidAreas, params.intensity).filter(
    (s) => !excluded.has(s.id) && canFit(s, oldCost),
  );

  const remaining = { ...params.targetWeights };
  params.items.forEach((item, i) => {
    const s = byId.get(item.exerciseId);
    if (s && i !== params.position) decay(remaining, s);
  });

  const rng = createRng(params.seed);
  let replacement: Stretch | undefined;
  let forZones = current.forZones;

  if (params.easier) {
    const easier = pool.filter(
      (s) => s.difficulty < old.difficulty && s.zones.primary.some((z) => old.zones.primary.includes(z)),
    );
    replacement = pickBest(easier, remaining, new Map(), rng);
    if (replacement) {
      const targeted = replacement.zones.primary.filter((z) => (params.targetWeights[z] ?? 0) > 0);
      if (targeted.length > 0) forZones = targeted;
    }
  } else if (params.mode === 'daily') {
    for (const zone of rankedZones(remaining)) {
      replacement = pickBest(pool.filter((s) => s.zones.primary.includes(zone)), remaining, new Map(), rng);
      if (replacement) {
        forZones = forZonesOf(replacement, params.targetWeights, zone);
        break;
      }
    }
  } else {
    const shared = pool.filter((s) => s.zones.primary.some((z) => old.zones.primary.includes(z)));
    replacement = pickBest(shared, remaining, new Map(), rng);
    if (replacement) {
      const targeted = replacement.zones.primary.filter((z) => (params.targetWeights[z] ?? 0) > 0);
      if (targeted.length > 0) forZones = targeted;
    }
  }
  if (!replacement) return null;

  return {
    exerciseId: replacement.id,
    durationSec: fitDuration(replacement, oldCost),
    bilateral: replacement.bilateral,
    forZones,
  };
}

function canFit(stretch: Stretch, targetCost: number): boolean {
  return DURATIONS.some((d) => Math.abs(cost(d, stretch.bilateral) - targetCost) <= MAX_COST_DIFF_SEC);
}

function fitDuration(stretch: Stretch, targetCost: number): DurationSec {
  if (Math.abs(cost(stretch.durationSec, stretch.bilateral) - targetCost) <= MAX_COST_DIFF_SEC) {
    return stretch.durationSec;
  }
  return DURATIONS.reduce((best, d) =>
    Math.abs(cost(d, stretch.bilateral) - targetCost) < Math.abs(cost(best, stretch.bilateral) - targetCost) ? d : best,
  );
}
