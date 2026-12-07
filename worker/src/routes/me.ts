import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { localDateParam } from '../lib/dates';
import { loadStreak } from '../lib/streak';
import { brokenVideoIds } from '../videos';

export const meRoutes = new Hono<AppEnv>();

meRoutes.get('/', async (c) => {
  const user = c.get('user');
  const [settings, streak, brokenVideos] = await Promise.all([
    c.env.DB.prepare('SELECT avoid_areas, disclaimer_accepted_at FROM user_settings WHERE user_id = ?')
      .bind(user.id)
      .first<{ avoid_areas: string; disclaimer_accepted_at: string | null }>(),
    loadStreak(c.env.DB, user.id, localDateParam(c.req.query('localDate'))),
    brokenVideoIds(c.env.DB),
  ]);
  return c.json({
    displayName: user.displayName,
    email: user.email,
    isAdmin: user.isAdmin,
    streak,
    brokenVideos,
    settings: {
      avoidAreas: settings ? (JSON.parse(settings.avoid_areas) as string[]) : [],
      disclaimerAcceptedAt: settings?.disclaimer_accepted_at ?? null,
    },
  });
});
