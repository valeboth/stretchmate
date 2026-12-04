import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { timingSafeEqualText } from '../lib/crypto';
import { handleUpdate, updateChatId, type TelegramUpdate } from '../telegram/webhook';

export const telegramRoutes = new Hono<AppEnv>();

telegramRoutes.post('/webhook', async (c) => {
  const secret = c.req.header('X-Telegram-Bot-Api-Secret-Token') ?? '';
  if (!c.env.TELEGRAM_WEBHOOK_SECRET || !timingSafeEqualText(secret, c.env.TELEGRAM_WEBHOOK_SECRET)) {
    return c.json({ error: 'forbidden' }, 403);
  }
  const update = await c.req.json<TelegramUpdate>().catch(() => null);
  if (!update || String(updateChatId(update)) !== c.env.ADMIN_CHAT_ID) {
    return c.json({ error: 'forbidden' }, 403);
  }
  await handleUpdate(c.env, update);
  return c.json({ ok: true });
});
