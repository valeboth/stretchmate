import { addDays } from '@stretchmate/generator';

export type Streak = { current: number; max: number };

export async function loadStreak(db: D1Database, userId: string, today: string): Promise<Streak> {
  const { results } = await db
    .prepare(`SELECT DISTINCT local_date FROM workout_sessions WHERE user_id = ? AND status = 'completed'`)
    .bind(userId)
    .all<{ local_date: string }>();
  return computeStreak(
    results.map((r) => r.local_date),
    today,
  );
}

export function computeStreak(completedDates: readonly string[], today: string): Streak {
  const days = new Set(completedDates);

  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }

  let max = 0;
  let run = 0;
  let previous: string | undefined;
  for (const day of [...days].sort()) {
    run = previous !== undefined && addDays(previous, 1) === day ? run + 1 : 1;
    max = Math.max(max, run);
    previous = day;
  }
  return { current, max };
}
