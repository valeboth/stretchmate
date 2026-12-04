export type Env = {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_URL: string;
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_WEBHOOK_SECRET: string;
  ADMIN_CHAT_ID: string;
  ADMIN_EMAIL: string;
};

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
};

export type AppEnv = {
  Bindings: Env;
  Variables: { user: SessionUser };
};
