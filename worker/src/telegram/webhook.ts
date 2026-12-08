import type { Env } from '../env';
import { randomToken, sha256Hex } from '../lib/crypto';
import { canonicalEmail } from '../lib/email';
import { HOUR_MS, isoIn, nowIso } from '../lib/time';
import { approvalKeyboard, callTelegram, sendAdminMessage } from './api';
import { checkVideos, reportVideos } from '../videos';
import { tgText } from './messages';

export type TelegramUpdate = {
  message?: { chat: { id: number }; text?: string };
  callback_query?: {
    id: string;
    data?: string;
    message?: { chat: { id: number }; message_id: number };
  };
};

export function updateChatId(update: TelegramUpdate): number | undefined {
  return update.message?.chat.id ?? update.callback_query?.message?.chat.id;
}

export async function handleUpdate(env: Env, update: TelegramUpdate): Promise<void> {
  if (update.callback_query) return handleDecision(env, update.callback_query);
  const text = update.message?.text?.trim();
  if (text) return handleCommand(env, text);
}

async function handleDecision(env: Env, query: NonNullable<TelegramUpdate['callback_query']>): Promise<void> {
  const match = /^(approve|reject|reset):(.+)$/.exec(query.data ?? '');
  if (!match) return callTelegram(env, 'answerCallbackQuery', { callback_query_id: query.id });
  const [, action, userId] = match as unknown as [string, 'approve' | 'reject' | 'reset', string];
  if (action === 'reset') return handleResetRequest(env, query, userId);

  const row = await env.DB.prepare(
    `UPDATE users SET status = ?, approved_at = ? WHERE id = ? AND status = 'pending' RETURNING display_name`,
  )
    .bind(action === 'approve' ? 'approved' : 'rejected', action === 'approve' ? nowIso() : null, userId)
    .first<{ display_name: string }>();

  await callTelegram(env, 'answerCallbackQuery', {
    callback_query_id: query.id,
    ...(row ? {} : { text: tgText.alreadyHandled }),
  });
  if (row && query.message) {
    await callTelegram(env, 'editMessageText', {
      chat_id: query.message.chat.id,
      message_id: query.message.message_id,
      text: action === 'approve' ? tgText.approved(row.display_name) : tgText.rejected(row.display_name),
    });
  }
}

async function handleResetRequest(
  env: Env,
  query: NonNullable<TelegramUpdate['callback_query']>,
  userId: string,
): Promise<void> {
  const user = await env.DB.prepare(`SELECT display_name FROM users WHERE id = ? AND status = 'approved'`)
    .bind(userId)
    .first<{ display_name: string }>();
  await callTelegram(env, 'answerCallbackQuery', {
    callback_query_id: query.id,
    ...(user ? {} : { text: tgText.alreadyHandled }),
  });
  if (!user || !query.message) return;
  const url = await newResetUrl(env, userId);
  await callTelegram(env, 'editMessageText', {
    chat_id: query.message.chat.id,
    message_id: query.message.message_id,
    text: tgText.resetLinkFor(user.display_name, url),
  });
}

async function newResetUrl(env: Env, userId: string): Promise<string> {
  const token = randomToken();
  await env.DB.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256Hex(token), userId, isoIn(HOUR_MS))
    .run();
  return `${env.APP_URL}/reset?token=${token}`;
}

async function handleCommand(env: Env, text: string): Promise<void> {
  const [rawCommand = '', ...args] = text.split(/\s+/);
  const command = rawCommand.replace(/@.*$/, '').toLowerCase();
  const email = args[0]?.toLowerCase();

  switch (command) {
    case '/pending':
      return listPending(env);
    case '/users':
      return listUsers(env);
    case '/revoke':
      return email ? revoke(env, email) : sendAdminMessage(env, tgText.usage('/revoke'));
    case '/reset':
      return email ? createResetLink(env, email) : sendAdminMessage(env, tgText.usage('/reset'));
    case '/checkvideos':
      return reportVideos(env, await checkVideos(env), true);
    default:
      return sendAdminMessage(env, tgText.help);
  }
}

async function listPending(env: Env): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT id, email, display_name FROM users WHERE status = 'pending' ORDER BY created_at`,
  ).all<{ id: string; email: string; display_name: string }>();
  if (results.length === 0) return sendAdminMessage(env, tgText.noPending);
  for (const u of results) {
    await sendAdminMessage(env, tgText.signupRequest(u.display_name, u.email), approvalKeyboard(u.id));
  }
}

async function listUsers(env: Env): Promise<void> {
  const { results } = await env.DB.prepare(
    `SELECT u.display_name, u.email, MAX(ws.created_at) AS last_session
     FROM users u LEFT JOIN workout_sessions ws ON ws.user_id = u.id
     WHERE u.status = 'approved' GROUP BY u.id ORDER BY u.display_name`,
  ).all<{ display_name: string; email: string; last_session: string | null }>();
  if (results.length === 0) return sendAdminMessage(env, tgText.noUsers);
  await sendAdminMessage(env, results.map((u) => tgText.userLine(u.display_name, u.email, u.last_session)).join('\n'));
}

async function findUserId(env: Env, email: string): Promise<string | undefined> {
  const row = await env.DB.prepare('SELECT id FROM users WHERE email_canonical = ?')
    .bind(canonicalEmail(email))
    .first<{ id: string }>();
  return row?.id;
}

async function revoke(env: Env, email: string): Promise<void> {
  const userId = await findUserId(env, email);
  if (!userId) return sendAdminMessage(env, tgText.userNotFound(email));
  await env.DB.batch([
    env.DB.prepare(`UPDATE users SET status = 'revoked' WHERE id = ?`).bind(userId),
    env.DB.prepare('DELETE FROM auth_sessions WHERE user_id = ?').bind(userId),
  ]);
  await sendAdminMessage(env, tgText.revoked(email));
}

async function createResetLink(env: Env, email: string): Promise<void> {
  const userId = await findUserId(env, email);
  if (!userId) return sendAdminMessage(env, tgText.userNotFound(email));
  await sendAdminMessage(env, tgText.resetLink(email, await newResetUrl(env, userId)));
}
