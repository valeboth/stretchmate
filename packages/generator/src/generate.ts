import { DURATIONS, ZONE_NEIGHBORS, type DurationSec, type Position, type Stretch, type ZoneId } from '@stretchmate/content';
import { createRng } from './random';
import { cost, decay, filterPool, forZonesOf, pickBest, rankedZones, recentPenalties } from './selection';
import type { GeneratedSession, GenerateParams, GenerationWarning, SessionItem } from './types';
import { computeTargetWeights } from './weights';

const TOLERANCE_SEC = { 3: 20, 7: 30, 15: 30 } as const;
const SHORTEN_THRESHOLD_SEC = 30;
const POSITION_ORDER: Record<Position, number> = { standing: 0, chair: 1, floor: 2 };

type Picked = { stretch: Stretch; durationSec: DurationSec; forZones: ZoneId[] };

export function generateSession(params: GenerateParams): GeneratedSession {
  const minutes = params.mode === 'desk' ? 3 : params.minutes;
  const budget = minutes * 60;
  const tolerance = TOLERANCE_SEC[minutes];
  const targetWeights = computeTargetWeights(params);
  const warnings = new Set<GenerationWarning>();

  if (rankedZones(targetWeights).length === 0) {
    return { items: [], totalSec: 0, warnings: ['no_targets'], targetWeights };
  }

  const remaining = { ...targetWeights };
  const pool = filterPool(params.catalog.stretches, params.mode, params.equipment, params.avoidAreas, params.intensity);
  const recent = recentPenalties(params.history.recentSessions);
  const rng = createRng(params.seed);
  const picked: Picked[] = [];

  const spent = () => picked.reduce((acc, p) => acc + cost(p.durationSec, p.stretch.bilateral), 0);
  const available = (room: number) =>
    pool.filter(
      (s) => !picked.some((p) => p.stretch.id === s.id) && cost(s.durationSec, s.bilateral) <= room,
    );

  const pickNext = (): boolean => {
    const candidates = available(budget + tolerance - spent());
    if (candidates.length === 0) return false;
    const zones = rankedZones(remaining);

    for (const zone of zones) {
      const best = pickBest(
        candidates.filter((s) => s.zones.primary.includes(zone)),
        remaining,
        recent,
        rng,
      );
      if (best) {
        picked.push({ stretch: best, durationSec: best.durationSec, forZones: forZonesOf(best, targetWeights, zone) });
        decay(remaining, best);
        return true;
      }
    }

    for (const zone of zones) {
      const neighbors = ZONE_NEIGHBORS[zone];
      const best = pickBest(
        candidates.filter((s) => s.zones.primary.some((z) => neighbors.includes(z))),
        remaining,
        recent,
        rng,
      );
      if (best) {
        picked.push({ stretch: best, durationSec: best.durationSec, forZones: [...best.zones.primary] });
        decay(remaining, best);
        warnings.add('used_neighbor_zones');
        return true;
      }
    }
    return false;
  };

  // Shortening a static frees room so that another exercise can fit (step 5 of the spec).
  const shortenOne = (): boolean => {
    if (budget - spent() <= SHORTEN_THRESHOLD_SEC) return false;
    for (const p of [...picked].reverse()) {
      if (p.stretch.kind !== 'static') continue;
      for (const shorter of DURATIONS.filter((d) => d < p.durationSec).reverse()) {
        const freed = cost(p.durationSec, p.stretch.bilateral) - cost(shorter, p.stretch.bilateral);
        if (available(budget + tolerance - spent() + freed).length > 0) {
          p.durationSec = shorter;
          return true;
        }
      }
    }
    return false;
  };

  while (spent() < budget - tolerance) {
    if (!pickNext() && !shortenOne()) break;
  }

  const total = spent();
  if (Math.abs(total - budget) > tolerance) warnings.add('time_out_of_tolerance');

  return {
    items: order(picked, params.mode === 'before' ? rankedZones(targetWeights)[0] : undefined).map(toItem),
    totalSec: total,
    warnings: [...warnings],
    targetWeights,
  };
}

function order(picked: Picked[], leadZone: ZoneId | undefined): Picked[] {
  const leads = (p: Picked) => (leadZone && p.stretch.zones.primary.includes(leadZone) ? 0 : 1);
  return picked
    .map((p, index) => ({ p, index }))
    .sort(
      (a, b) =>
        leads(a.p) - leads(b.p) ||
        POSITION_ORDER[a.p.stretch.position] - POSITION_ORDER[b.p.stretch.position] ||
        a.index - b.index,
    )
    .map(({ p }) => p);
}

function toItem(p: Picked): SessionItem {
  return {
    exerciseId: p.stretch.id,
    durationSec: p.durationSec,
    bilateral: p.stretch.bilateral,
    forZones: p.forZones,
  };
}
