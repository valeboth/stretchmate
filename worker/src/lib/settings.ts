import { SENSITIVE_AREAS, type SensitiveArea } from '@stretchmate/content';
import { addDays } from '@stretchmate/generator';

export const AVOID_QUESTION_DAYS = 14;

export type UserSettings = {
  avoidAreas: SensitiveArea[];
  avoidSince: Partial<Record<SensitiveArea, string>>;
  disclaimerAcceptedAt: string | null;
};

export async function loadSettings(db: D1Database, userId: string): Promise<UserSettings> {
  const row = await db
    .prepare('SELECT avoid_areas, avoid_since, disclaimer_accepted_at FROM user_settings WHERE user_id = ?')
    .bind(userId)
    .first<{ avoid_areas: string; avoid_since: string; disclaimer_accepted_at: string | null }>();
  if (!row) return { avoidAreas: [], avoidSince: {}, disclaimerAcceptedAt: null };
  const avoidAreas = (JSON.parse(row.avoid_areas) as string[]).filter((a): a is SensitiveArea =>
    (SENSITIVE_AREAS as readonly string[]).includes(a),
  );
  return {
    avoidAreas,
    avoidSince: JSON.parse(row.avoid_since) as Partial<Record<SensitiveArea, string>>,
    disclaimerAcceptedAt: row.disclaimer_accepted_at,
  };
}

export async function saveSettings(db: D1Database, userId: string, settings: UserSettings): Promise<void> {
  await db
    .prepare(
      `INSERT INTO user_settings (user_id, avoid_areas, avoid_since, disclaimer_accepted_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET avoid_areas = excluded.avoid_areas, avoid_since = excluded.avoid_since,
         disclaimer_accepted_at = excluded.disclaimer_accepted_at`,
    )
    .bind(userId, JSON.stringify(settings.avoidAreas), JSON.stringify(settings.avoidSince), settings.disclaimerAcceptedAt)
    .run();
}

// The first avoided area that has been on for 14+ days; the app asks whether it is still needed.
export function avoidAreaToConfirm(settings: UserSettings, today: string): SensitiveArea | null {
  const limit = addDays(today, -AVOID_QUESTION_DAYS);
  return settings.avoidAreas.find((a) => (settings.avoidSince[a] ?? today) <= limit) ?? null;
}
