import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { localDateParam } from '../lib/dates';
import { avoidAreaToConfirm, loadSettings } from '../lib/settings';
import { loadStreak } from '../lib/streak';
import { brokenVideoIds } from '../videos';
import { isTestDue } from './tests';

export const meRoutes = new Hono<AppEnv>();

meRoutes.get('/', async (c) => {
  const user = c.get('user');
  const today = localDateParam(c.req.query('localDate'));
  const [settings, streak, brokenVideos, testDue] = await Promise.all([
    loadSettings(c.env.DB, user.id),
    loadStreak(c.env.DB, user.id, today),
    brokenVideoIds(c.env.DB),
    isTestDue(c.env.DB, user.id, today),
  ]);
  return c.json({
    displayName: user.displayName,
    email: user.email,
    isAdmin: user.isAdmin,
    streak,
    brokenVideos,
    testDue,
    avoidToConfirm: avoidAreaToConfirm(settings, today),
    settings: {
      avoidAreas: settings.avoidAreas,
      disclaimerAcceptedAt: settings.disclaimerAcceptedAt,
    },
  });
});
