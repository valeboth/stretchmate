import { SENSITIVE_AREAS } from '@stretchmate/content';
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../env';
import { localDateParam } from '../lib/dates';
import { loadSettings, saveSettings } from '../lib/settings';
import { nowIso } from '../lib/time';
import { parseBody } from '../lib/validate';

const settingsSchema = z.object({
  avoidAreas: z.array(z.enum(SENSITIVE_AREAS)).max(SENSITIVE_AREAS.length).optional(),
  confirmAvoid: z.array(z.enum(SENSITIVE_AREAS)).max(SENSITIVE_AREAS.length).optional(),
  acceptDisclaimer: z.literal(true).optional(),
  localDate: z.iso.date().optional(),
});

export const settingsRoutes = new Hono<AppEnv>();

settingsRoutes.put('/', async (c) => {
  const body = await parseBody(c, settingsSchema);
  if (!body.ok) return body.response;
  const user = c.get('user');
  const today = localDateParam(body.data.localDate);
  const settings = await loadSettings(c.env.DB, user.id);

  if (body.data.avoidAreas) {
    const next = [...new Set(body.data.avoidAreas)];
    settings.avoidSince = Object.fromEntries(next.map((a) => [a, settings.avoidSince[a] ?? today]));
    settings.avoidAreas = next;
  }
  for (const area of body.data.confirmAvoid ?? []) {
    if (settings.avoidAreas.includes(area)) settings.avoidSince[area] = today;
  }
  if (body.data.acceptDisclaimer && !settings.disclaimerAcceptedAt) settings.disclaimerAcceptedAt = nowIso();

  await saveSettings(c.env.DB, user.id, settings);
  return c.json({ avoidAreas: settings.avoidAreas, disclaimerAcceptedAt: settings.disclaimerAcceptedAt });
});
