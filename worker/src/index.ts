import { Hono } from 'hono';
import { loadSession } from './auth/sessions';
import type { AppEnv, Env } from './env';
import { authRoutes } from './routes/auth';
import { historyRoutes } from './routes/history';
import { meRoutes } from './routes/me';
import { sessionRoutes } from './routes/sessions';
import { settingsRoutes } from './routes/settings';
import { testRoutes } from './routes/tests';
import { telegramRoutes } from './routes/telegram';
import { checkVideos, reportVideos } from './videos';

export const app = new Hono<AppEnv>().basePath('/api');

const PUBLIC_PREFIXES = ['/api/auth/', '/api/telegram/webhook', '/api/health'];

app.use('*', async (c, next) => {
  if (PUBLIC_PREFIXES.some((p) => c.req.path.startsWith(p))) return next();
  const user = await loadSession(c, c.env.DB);
  if (!user) return c.json({ error: 'unauthorized' }, 401);
  c.set('user', user);
  return next();
});

app.get('/health', (c) => c.json({ ok: true }));
app.route('/auth', authRoutes);
app.route('/me', meRoutes);
app.route('/sessions', sessionRoutes);
app.route('/settings', settingsRoutes);
app.route('/tests', testRoutes);
app.route('/', historyRoutes);
app.route('/telegram', telegramRoutes);

app.notFound((c) => c.json({ error: 'not_found' }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'internal_error' }, 500);
});

export default {
  fetch: app.fetch,
  scheduled(_controller, env, ctx) {
    ctx.waitUntil(checkVideos(env).then((checks) => reportVideos(env, checks, false)));
  },
} satisfies ExportedHandler<Env>;
