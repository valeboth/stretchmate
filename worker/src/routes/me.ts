import { Hono } from 'hono';
import type { AppEnv } from '../env';

export const meRoutes = new Hono<AppEnv>();

meRoutes.get('/', async (c) => {
  const user = c.get('user');
  const settings = await c.env.DB.prepare(
    'SELECT avoid_areas, disclaimer_accepted_at FROM user_settings WHERE user_id = ?',
  )
    .bind(user.id)
    .first<{ avoid_areas: string; disclaimer_accepted_at: string | null }>();
  return c.json({
    displayName: user.displayName,
    email: user.email,
    isAdmin: user.isAdmin,
    settings: {
      avoidAreas: settings ? (JSON.parse(settings.avoid_areas) as string[]) : [],
      disclaimerAcceptedAt: settings?.disclaimer_accepted_at ?? null,
    },
  });
});
