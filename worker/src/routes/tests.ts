import { MOBILITY_TEST_IDS } from '@stretchmate/content';
import { addDays } from '@stretchmate/generator';
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { nowIso } from '../lib/time';
import { parseBody } from '../lib/validate';

const FIRST_TEST_AFTER_DAYS = 7;
const RETEST_AFTER_DAYS = 28;

const score = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const testSchema = z.object({
  results: z.object(Object.fromEntries(MOBILITY_TEST_IDS.map((id) => [id, score])) as Record<
    (typeof MOBILITY_TEST_IDS)[number],
    typeof score
  >).strict(),
});

// Due when the user has trained for a week without ever testing, or 28 days after the last test.
export async function isTestDue(db: D1Database, userId: string, today: string): Promise<boolean> {
  const [last, first] = await Promise.all([
    db.prepare('SELECT MAX(taken_at) AS at FROM mobility_tests WHERE user_id = ?').bind(userId).first<{ at: string | null }>(),
    db
      .prepare(`SELECT MIN(local_date) AS d FROM workout_sessions WHERE user_id = ? AND status = 'completed'`)
      .bind(userId)
      .first<{ d: string | null }>(),
  ]);
  if (last?.at) return last.at.slice(0, 10) <= addDays(today, -RETEST_AFTER_DAYS);
  return !!first?.d && first.d <= addDays(today, -FIRST_TEST_AFTER_DAYS);
}

export const testRoutes = new Hono<AppEnv>();

testRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, taken_at, results FROM mobility_tests WHERE user_id = ? ORDER BY taken_at DESC, rowid DESC',
  )
    .bind(c.get('user').id)
    .all<{ id: string; taken_at: string; results: string }>();
  return c.json({ tests: results.map((r) => ({ id: r.id, takenAt: r.taken_at, results: JSON.parse(r.results) })) });
});

testRoutes.post('/', async (c) => {
  const body = await parseBody(c, testSchema);
  if (!body.ok) return body.response;
  const id = crypto.randomUUID();
  const takenAt = nowIso();
  await c.env.DB.prepare('INSERT INTO mobility_tests (id, user_id, taken_at, results) VALUES (?, ?, ?, ?)')
    .bind(id, c.get('user').id, takenAt, JSON.stringify(body.data.results))
    .run();
  return c.json({ id, takenAt, results: body.data.results }, 201);
});
