import { ZONE_IDS, type ZoneId } from '@stretchmate/content';
import { daysBetween } from '@stretchmate/generator';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { localDateParam } from '../lib/dates';
import { loadStreak } from '../lib/streak';
import { abandonStale } from './sessions';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export const historyRoutes = new Hono<AppEnv>();

historyRoutes.get('/history', async (c) => {
  const month = c.req.query('month') ?? '';
  if (!MONTH.test(month)) return c.json({ error: 'invalid_input' }, 400);
  const user = c.get('user');
  const db = c.env.DB;
  await abandonStale(db, user.id);

  const [{ results }, streak] = await Promise.all([
    db
      .prepare(
        `SELECT ws.id, ws.mode, ws.minutes, ws.intensity, ws.local_date, ws.completed_at,
                COUNT(si.position) AS exercises,
                COALESCE(SUM(CASE WHEN si.bilateral = 1 THEN si.duration_sec * 2 ELSE si.duration_sec END), 0) AS worked_sec
         FROM workout_sessions ws
         LEFT JOIN session_items si ON si.session_id = ws.id AND si.completed = 1
         WHERE ws.user_id = ? AND ws.status = 'completed' AND ws.local_date LIKE ?
         GROUP BY ws.id
         ORDER BY ws.local_date DESC, ws.completed_at DESC`,
      )
      .bind(user.id, `${month}-%`)
      .all<{
        id: string;
        mode: string;
        minutes: number;
        intensity: string | null;
        local_date: string;
        completed_at: string;
        exercises: number;
        worked_sec: number;
      }>(),
    loadStreak(db, user.id, localDateParam(c.req.query('localDate'))),
  ]);

  return c.json({
    month,
    streak,
    sessions: results.map((r) => ({
      id: r.id,
      mode: r.mode,
      minutes: r.minutes,
      intensity: r.intensity,
      localDate: r.local_date,
      completedAt: r.completed_at,
      exercises: r.exercises,
      workedSec: r.worked_sec,
    })),
  });
});

historyRoutes.get('/body-map', async (c) => {
  const user = c.get('user');
  const today = localDateParam(c.req.query('localDate'));
  const { results } = await c.env.DB.prepare(
    `SELECT zone, MAX(local_date) AS last_date FROM zone_exposures
     WHERE user_id = ? AND kind = 'stretched' AND local_date <= ?
     GROUP BY zone`,
  )
    .bind(user.id, today)
    .all<{ zone: ZoneId; last_date: string }>();

  const last = new Map(results.map((r) => [r.zone, r.last_date]));
  const zones = Object.fromEntries(
    ZONE_IDS.map((zone) => {
      const date = last.get(zone);
      return [zone, date ? daysBetween(date, today) : null];
    }),
  ) as Record<ZoneId, number | null>;
  return c.json({ today, zones });
});
