export type ApiResult<T> = { ok: boolean; status: number; data: T | null; error: string | null };

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    return { ok: res.ok, status: res.status, data: res.ok ? json : null, error: res.ok ? null : (json?.error ?? null) };
  } catch {
    return { ok: false, status: 0, data: null, error: 'network' };
  }
}

export type Me = {
  displayName: string;
  email: string;
  isAdmin: boolean;
  streak: { current: number; max: number };
  week: { activeDays: number; minutes: number };
  brokenVideos: string[];
  testDue: boolean;
  avoidToConfirm: string | null;
  settings: { avoidAreas: string[]; disclaimerAcceptedAt: string | null };
};

export type Credentials = { email: string; password: string };
