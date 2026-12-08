import type { Env } from '../env';

export type InlineKeyboard = { inline_keyboard: { text: string; callback_data: string }[][] };

export async function callTelegram(env: Env, method: string, body: Record<string, unknown>): Promise<void> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) console.error(`telegram ${method} failed: ${res.status} ${await res.text()}`);
  } catch (err) {
    console.error(`telegram ${method} failed`, err);
  }
}

export function sendAdminMessage(env: Env, text: string, replyMarkup?: InlineKeyboard): Promise<void> {
  return callTelegram(env, 'sendMessage', {
    chat_id: env.ADMIN_CHAT_ID,
    text,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

export function resetKeyboard(userId: string): InlineKeyboard {
  return { inline_keyboard: [[{ text: '🔑 Trimite link', callback_data: `reset:${userId}` }]] };
}

export function approvalKeyboard(userId: string): InlineKeyboard {
  return {
    inline_keyboard: [
      [
        { text: '✅ Approve', callback_data: `approve:${userId}` },
        { text: '❌ Reject', callback_data: `reject:${userId}` },
      ],
    ],
  };
}
