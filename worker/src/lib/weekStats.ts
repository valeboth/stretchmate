import { addDays } from '@stretchmate/generator';

export type WeekStats = { activeDays: number; minutes: number };

// Monday-to-today of the client's current week.
export async function loadWeekStats(db: D1Database, userId: string, today: string): Promise<WeekStats> {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const monday = addDays(today, -weekday);
  const row = await db
    .prepare(
      `SELECT COUNT(DISTINCT ws.local_date) AS days,
              COALESCE(SUM(CASE WHEN si.bilateral = 1 THEN si.duration_sec * 2 ELSE si.duration_sec END), 0) AS seconds
       FROM workout_sessions ws
       LEFT JOIN session_items si ON si.session_id = ws.id AND si.completed = 1
       WHERE ws.user_id = ? AND ws.status = 'completed' AND ws.local_date BETWEEN ? AND ?`,
    )
    .bind(userId, monday, today)
    .first<{ days: number; seconds: number }>();
  return { activeDays: row?.days ?? 0, minutes: Math.round((row?.seconds ?? 0) / 60) };
}
