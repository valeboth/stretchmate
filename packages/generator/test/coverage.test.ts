import { describe, expect, it } from 'vitest';
import { EQUIPMENT, ZONE_IDS, type Equipment, type Minutes, type ZoneId } from '@stretchmate/content';
import { generateSession, type Exposure } from '../src';
import { addDays, exposuresFor, realCatalog } from './helpers';

const DAYS_TO_FULL_COVERAGE: Record<Minutes, number> = { 3: 10, 7: 7, 15: 4 };

function daysUntilAllZonesStretched(minutes: Minutes, equipment: Equipment[], seed: number): number {
  const exposures: Exposure[] = [];
  const recentSessions: string[][] = [];
  const covered = new Set<ZoneId>();
  let today = '2026-12-01';

  for (let day = 1; day <= 30; day++) {
    const session = generateSession({
      mode: 'daily',
      minutes,
      equipment,
      avoidAreas: [],
      history: { today, exposures, recentSessions: recentSessions.slice(-3) },
      latestTest: null,
      seed: seed * 1000 + day,
      catalog: realCatalog,
    });
    const todays = exposuresFor(session, realCatalog, today);
    exposures.push(...todays);
    recentSessions.push(session.items.map((i) => i.exerciseId));
    for (const e of todays) covered.add(e.zone);
    if (covered.size === ZONE_IDS.length) return day;
    today = addDays(today, 1);
  }
  return Infinity;
}

describe('daily coverage on the real content', () => {
  const setups: [string, Equipment[]][] = [
    ['no equipment', []],
    ['all equipment', [...EQUIPMENT]],
  ];
  for (const [label, equipment] of setups) {
    for (const minutes of [3, 7, 15] as const) {
      it(`${minutes} min, ${label}: all 14 zones within ${DAYS_TO_FULL_COVERAGE[minutes]} days`, () => {
        for (let seed = 0; seed < 20; seed++) {
          expect(daysUntilAllZonesStretched(minutes, equipment, seed)).toBeLessThanOrEqual(
            DAYS_TO_FULL_COVERAGE[minutes],
          );
        }
      });
    }
  }
});
