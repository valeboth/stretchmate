import { stretches as allStretches, type Stretch } from '@stretchmate/content';
import type { Env } from './env';
import { nowIso } from './lib/time';
import { sendAdminMessage } from './telegram/api';
import { tgText } from './telegram/messages';

export type VideoStatus = 'ok' | 'broken' | 'not_embeddable';
export type VideoCheck = { exerciseId: string; name: string; youtubeId: string; status: VideoStatus };

// oEmbed needs no API quota: 200 = embeddable, 401/403 = embedding disabled, 404 = gone.
async function checkOne(youtubeId: string): Promise<VideoStatus | null> {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`;
  try {
    const res = await fetch(url);
    if (res.status === 200) return 'ok';
    if (res.status === 401 || res.status === 403) return 'not_embeddable';
    if (res.status === 404 || res.status === 400) return 'broken';
    return null;
  } catch {
    return null;
  }
}

// Workers Free allows 50 subrequests per invocation; leave room for the Telegram alert.
export const MAX_CHECKS_PER_RUN = 40;

export async function checkVideos(env: Env, stretches: readonly Stretch[] = allStretches): Promise<VideoCheck[]> {
  const { results } = await env.DB.prepare('SELECT exercise_id, youtube_id, checked_at FROM video_status').all<{
    exercise_id: string;
    youtube_id: string;
    checked_at: string;
  }>();
  const lastChecked = new Map(results.map((r) => [r.exercise_id, r]));
  const checkedAt = (s: Stretch) => {
    const row = lastChecked.get(s.id);
    return row && row.youtube_id === s.video?.youtubeId ? row.checked_at : '';
  };
  const curated = stretches
    .filter((s) => s.video?.status === 'ok')
    .sort((a, b) => checkedAt(a).localeCompare(checkedAt(b)))
    .slice(0, MAX_CHECKS_PER_RUN);

  const checks: VideoCheck[] = [];
  for (const s of curated) {
    const youtubeId = s.video!.youtubeId;
    const status = await checkOne(youtubeId);
    if (status) checks.push({ exerciseId: s.id, name: s.name.en, youtubeId, status });
  }

  if (checks.length > 0) {
    const checkedAt = nowIso();
    await env.DB.batch(
      checks.map((c) =>
        env.DB.prepare(
          `INSERT INTO video_status (exercise_id, youtube_id, status, checked_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(exercise_id) DO UPDATE SET youtube_id = excluded.youtube_id, status = excluded.status, checked_at = excluded.checked_at`,
        ).bind(c.exerciseId, c.youtubeId, c.status, checkedAt),
      ),
    );
  }
  return checks;
}

export async function reportVideos(env: Env, checks: VideoCheck[], always: boolean): Promise<void> {
  const problems = checks.filter((c) => c.status !== 'ok');
  if (problems.length > 0) {
    await sendAdminMessage(env, tgText.videoProblems(problems.map((p) => tgText.videoProblemLine(p.name, p.youtubeId, p.status))));
  } else if (always) {
    await sendAdminMessage(env, tgText.videosOk(checks.length));
  }
}

export async function brokenVideoIds(db: D1Database, stretches: readonly Stretch[] = allStretches): Promise<string[]> {
  const { results } = await db
    .prepare(`SELECT exercise_id, youtube_id FROM video_status WHERE status != 'ok'`)
    .all<{ exercise_id: string; youtube_id: string }>();
  const current = new Map(stretches.map((s) => [s.id, s.video?.youtubeId]));
  // A re-curated exercise has a new YouTube id, so its old failure no longer applies.
  return results.filter((r) => current.get(r.exercise_id) === r.youtube_id).map((r) => r.exercise_id);
}
