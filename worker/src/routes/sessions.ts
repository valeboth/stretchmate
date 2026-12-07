import {
  ACTIVITY_IDS,
  DESK_EQUIPMENT,
  EQUIPMENT,
  INTENSITIES,
  ZONE_IDS,
  gymExercises,
  stretches,
  type Equipment,
  type Intensity,
  type Mode,
  type SensitiveArea,
  type ZoneId,
} from '@stretchmate/content';
import {
  addDays,
  cost,
  generateSession,
  swapItem,
  type Catalog,
  type Exposure,
  type SessionItem,
  type ZoneWeights,
} from '@stretchmate/generator';
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { computeStreak } from '../lib/streak';
import { HOUR_MS, nowIso } from '../lib/time';
import { parseBody } from '../lib/validate';

const HISTORY_DAYS = 21;
const RECENT_SESSIONS = 3;
const STALE_MS = 6 * HOUR_MS;

const catalog: Catalog = { stretches, gymExercises };
const stretchById = new Map(stretches.map((s) => [s.id, s]));

const createSchema = z.object({
  mode: z.enum(['daily', 'before', 'after', 'desk']),
  minutes: z.union([z.literal(3), z.literal(7), z.literal(15)]),
  equipment: z.array(z.enum(EQUIPMENT)).max(EQUIPMENT.length),
  input: z
    .object({
      zones: z.array(z.enum(ZONE_IDS)).max(ZONE_IDS.length),
      gymExerciseIds: z.array(z.string().max(100)).max(50),
      activities: z.array(z.enum(ACTIVITY_IDS)).max(ACTIVITY_IDS.length),
    })
    .optional(),
  intensity: z.enum(INTENSITIES).optional(),
  localDate: z.iso.date(),
  tz: z.string().min(1).max(64),
});
const swapSchema = z.object({ position: z.int().min(0).max(100) });
const completeSchema = z.object({ completedPositions: z.array(z.int().min(0).max(100)).min(1).max(100) });

type SessionRow = {
  id: string;
  mode: Mode;
  minutes: number;
  intensity: Intensity | null;
  equipment: string;
  input: string;
  target_weights: string;
  status: string;
  local_date: string;
  created_at: string;
};
type ItemRow = {
  position: number;
  exercise_id: string;
  duration_sec: number;
  bilateral: number;
  swapped_from: string | null;
};

function forZones(exerciseId: string, targetWeights: ZoneWeights): ZoneId[] {
  const primary = stretchById.get(exerciseId)?.zones.primary ?? [];
  const targeted = primary.filter((z) => (targetWeights[z] ?? 0) > 0);
  return targeted.length > 0 ? targeted : [...primary];
}

function toItem(row: ItemRow, targetWeights: ZoneWeights): SessionItem & { position: number } {
  return {
    position: row.position,
    exerciseId: row.exercise_id,
    durationSec: row.duration_sec as SessionItem['durationSec'],
    bilateral: row.bilateral === 1,
    forZones: forZones(row.exercise_id, targetWeights),
  };
}

async function loadAvoidAreas(db: D1Database, userId: string): Promise<SensitiveArea[]> {
  const row = await db
    .prepare('SELECT avoid_areas FROM user_settings WHERE user_id = ?')
    .bind(userId)
    .first<{ avoid_areas: string }>();
  return row ? (JSON.parse(row.avoid_areas) as SensitiveArea[]) : [];
}

async function abandonStale(db: D1Database, userId: string): Promise<void> {
  await db
    .prepare(`UPDATE workout_sessions SET status = 'abandoned' WHERE user_id = ? AND status = 'in_progress' AND created_at < ?`)
    .bind(userId, new Date(Date.now() - STALE_MS).toISOString())
    .run();
}

async function loadOpenSession(db: D1Database, userId: string, id: string) {
  await abandonStale(db, userId);
  const session = await db
    .prepare('SELECT * FROM workout_sessions WHERE id = ? AND user_id = ?')
    .bind(id, userId)
    .first<SessionRow>();
  if (!session) return { error: 'not_found' as const, status: 404 as const };
  if (session.status !== 'in_progress') return { error: 'not_in_progress' as const, status: 409 as const };
  const { results } = await db
    .prepare('SELECT position, exercise_id, duration_sec, bilateral, swapped_from FROM session_items WHERE session_id = ? ORDER BY position')
    .bind(id)
    .all<ItemRow>();
  return { session, items: results };
}

const randomSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]!;

export const sessionRoutes = new Hono<AppEnv>();

sessionRoutes.post('/', async (c) => {
  const body = await parseBody(c, createSchema);
  if (!body.ok) return body.response;
  const { mode, localDate } = body.data;
  const user = c.get('user');
  const db = c.env.DB;
  const minutes = mode === 'desk' ? 3 : body.data.minutes;
  const equipment: Equipment[] = [...new Set(body.data.equipment)].filter(
    (e) => mode !== 'desk' || DESK_EQUIPMENT.includes(e),
  );
  const input = mode === 'before' || mode === 'after' ? body.data.input : undefined;
  const intensity = mode === 'daily' ? body.data.intensity : undefined;
  if (mode === 'daily' && !intensity) return c.json({ error: 'invalid_input' }, 400);

  await abandonStale(db, user.id);
  const [exposures, recent, test, avoidAreas] = await Promise.all([
    db
      .prepare('SELECT local_date, zone, kind, amount FROM zone_exposures WHERE user_id = ? AND local_date >= ? AND local_date <= ?')
      .bind(user.id, addDays(localDate, -HISTORY_DAYS), localDate)
      .all<{ local_date: string; zone: ZoneId; kind: Exposure['kind']; amount: number }>(),
    db
      .prepare(
        `SELECT si.session_id, si.exercise_id FROM session_items si
         WHERE si.session_id IN (
           SELECT id FROM workout_sessions WHERE user_id = ? AND status = 'completed' ORDER BY completed_at DESC LIMIT ?
         )`,
      )
      .bind(user.id, RECENT_SESSIONS)
      .all<{ session_id: string; exercise_id: string }>(),
    db
      .prepare('SELECT results FROM mobility_tests WHERE user_id = ? ORDER BY taken_at DESC LIMIT 1')
      .bind(user.id)
      .first<{ results: string }>(),
    loadAvoidAreas(db, user.id),
  ]);

  const bySession = new Map<string, string[]>();
  for (const r of recent.results) bySession.set(r.session_id, [...(bySession.get(r.session_id) ?? []), r.exercise_id]);
  const recentSessions = [...bySession.values()];

  const generated = generateSession({
    mode,
    minutes,
    equipment,
    input,
    intensity,
    avoidAreas,
    history: {
      today: localDate,
      exposures: exposures.results.map((e) => ({ localDate: e.local_date, zone: e.zone, kind: e.kind, amount: e.amount })),
      recentSessions,
    },
    latestTest: test ? JSON.parse(test.results) : null,
    seed: randomSeed(),
    catalog,
  });

  if (generated.items.length === 0) {
    return c.json({ error: 'no_exercises', warnings: generated.warnings }, 422);
  }

  const id = crypto.randomUUID();
  await db.batch([
    db
      .prepare(
        `INSERT INTO workout_sessions (id, user_id, mode, minutes, intensity, equipment, input, target_weights, local_date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        user.id,
        mode,
        minutes,
        intensity ?? null,
        JSON.stringify(equipment),
        JSON.stringify(input ?? { zones: [], gymExerciseIds: [], activities: [] }),
        JSON.stringify(generated.targetWeights),
        localDate,
        nowIso(),
      ),
    ...generated.items.map((item, position) =>
      db
        .prepare('INSERT INTO session_items (session_id, position, exercise_id, duration_sec, bilateral) VALUES (?, ?, ?, ?, ?)')
        .bind(id, position, item.exerciseId, item.durationSec, item.bilateral ? 1 : 0),
    ),
  ]);

  return c.json(
    {
      id,
      mode,
      minutes,
      intensity: intensity ?? null,
      totalSec: generated.totalSec,
      warnings: generated.warnings,
      items: generated.items.map((item, position) => ({ position, ...item })),
    },
    201,
  );
});

sessionRoutes.post('/:id/swap', async (c) => {
  const body = await parseBody(c, swapSchema);
  if (!body.ok) return body.response;
  const user = c.get('user');
  const loaded = await loadOpenSession(c.env.DB, user.id, c.req.param('id'));
  if ('error' in loaded) return c.json({ error: loaded.error }, loaded.status);
  const { session, items } = loaded;
  const { position } = body.data;
  const current = items.find((i) => i.position === position);
  if (!current) return c.json({ error: 'invalid_position' }, 400);

  const targetWeights = JSON.parse(session.target_weights) as ZoneWeights;
  const next = swapItem({
    mode: session.mode,
    equipment: JSON.parse(session.equipment) as Equipment[],
    avoidAreas: await loadAvoidAreas(c.env.DB, user.id),
    intensity: session.intensity ?? undefined,
    targetWeights,
    items: items.map((i) => toItem(i, targetWeights)),
    swappedOut: items.flatMap((i) => (i.swapped_from ? [i.swapped_from] : [])),
    position: items.indexOf(current),
    seed: randomSeed(),
    catalog,
  });
  if (!next) return c.json({ error: 'no_alternatives' }, 409);

  await c.env.DB.prepare(
    'UPDATE session_items SET exercise_id = ?, duration_sec = ?, bilateral = ?, swapped_from = ? WHERE session_id = ? AND position = ?',
  )
    .bind(next.exerciseId, next.durationSec, next.bilateral ? 1 : 0, current.exercise_id, session.id, position)
    .run();

  return c.json({ item: { position, ...next } });
});

sessionRoutes.post('/:id/complete', async (c) => {
  const body = await parseBody(c, completeSchema);
  if (!body.ok) return body.response;
  const user = c.get('user');
  const db = c.env.DB;
  const loaded = await loadOpenSession(db, user.id, c.req.param('id'));
  if ('error' in loaded) return c.json({ error: loaded.error }, loaded.status);
  const { session, items } = loaded;

  const wanted = new Set(body.data.completedPositions);
  const completed = items.filter((i) => wanted.has(i.position));
  if (completed.length === 0) return c.json({ error: 'invalid_input' }, 400);

  const exposures: { zone: ZoneId; kind: 'stretched' | 'trained'; amount: number }[] = [];
  for (const item of completed) {
    const stretch = stretchById.get(item.exercise_id);
    if (!stretch) continue;
    const seconds = cost(item.duration_sec, item.bilateral === 1);
    for (const zone of stretch.zones.primary) exposures.push({ zone, kind: 'stretched', amount: seconds });
    for (const zone of stretch.zones.secondary) exposures.push({ zone, kind: 'stretched', amount: seconds / 2 });
  }
  if (session.mode === 'before' || session.mode === 'after') {
    for (const [zone, weight] of Object.entries(JSON.parse(session.target_weights) as ZoneWeights)) {
      if (weight && weight > 0) exposures.push({ zone: zone as ZoneId, kind: 'trained', amount: weight });
    }
  }

  await db.batch([
    db
      .prepare(`UPDATE session_items SET completed = 1 WHERE session_id = ? AND position IN (${completed.map(() => '?').join(',')})`)
      .bind(session.id, ...completed.map((i) => i.position)),
    db
      .prepare(`UPDATE workout_sessions SET status = 'completed', completed_at = ? WHERE id = ?`)
      .bind(nowIso(), session.id),
    ...exposures.map((e) =>
      db
        .prepare('INSERT INTO zone_exposures (user_id, local_date, zone, kind, amount, session_id) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(user.id, session.local_date, e.zone, e.kind, e.amount, session.id),
    ),
  ]);

  const { results } = await db
    .prepare(`SELECT DISTINCT local_date FROM workout_sessions WHERE user_id = ? AND status = 'completed'`)
    .bind(user.id)
    .all<{ local_date: string }>();
  return c.json({ streak: computeStreak(results.map((r) => r.local_date), session.local_date) });
});

sessionRoutes.post('/:id/abandon', async (c) => {
  const user = c.get('user');
  const loaded = await loadOpenSession(c.env.DB, user.id, c.req.param('id'));
  if ('error' in loaded) return c.json({ error: loaded.error }, loaded.status);
  await c.env.DB.prepare(`UPDATE workout_sessions SET status = 'abandoned' WHERE id = ? AND status = 'in_progress'`)
    .bind(loaded.session.id)
    .run();
  return c.json({ ok: true });
});
