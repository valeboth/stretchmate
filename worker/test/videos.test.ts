import { stretches, type Stretch } from '@stretchmate/content';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { brokenVideoIds, checkVideos, MAX_CHECKS_PER_RUN, reportVideos } from '../src/videos';
import { setup } from './harness';

afterEach(() => {
  vi.unstubAllGlobals();
});

const withVideo = (s: Stretch, youtubeId: string): Stretch => ({
  ...s,
  video: { youtubeId, start: 5, end: 40, status: 'ok', checkedAt: '2026-12-07' },
});

const catalog: Stretch[] = [
  withVideo(stretches[0]!, 'AAAAAAAAAAA'),
  withVideo(stretches[1]!, 'BBBBBBBBBBB'),
  withVideo(stretches[2]!, 'CCCCCCCCCCC'),
  stretches[3]!,
];

describe('weekly video check', () => {
  it('classifies oEmbed answers, stores them and alerts only on problems', async () => {
    const h = setup();
    h.oembed['BBBBBBBBBBB'] = 404;
    h.oembed['CCCCCCCCCCC'] = 401;

    const checks = await checkVideos(h.env, catalog);
    expect(checks.map((c) => c.status)).toEqual(['ok', 'broken', 'not_embeddable']);
    expect(h.oembedCalls).toHaveLength(3);
    expect(h.db.prepare('SELECT exercise_id, status FROM video_status ORDER BY exercise_id').all()).toHaveLength(3);

    await reportVideos(h.env, checks, false);
    expect(h.telegram).toHaveLength(1);
    const text = String(h.telegram[0]!.body.text);
    expect(text).toContain('BBBBBBBBBBB');
    expect(text).toContain('CCCCCCCCCCC');
    expect(text).not.toContain('AAAAAAAAAAA');
  });

  it('stays quiet on the cron when everything is fine, but answers /checkvideos', async () => {
    const h = setup();
    const checks = await checkVideos(h.env, catalog);
    await reportVideos(h.env, checks, false);
    expect(h.telegram).toHaveLength(0);
    await reportVideos(h.env, checks, true);
    expect(String(h.telegram[0]!.body.text)).toContain('3 verificate');
  });

  it('skips transient errors instead of reporting them', async () => {
    const h = setup();
    h.oembed['AAAAAAAAAAA'] = 503;
    const checks = await checkVideos(h.env, catalog);
    expect(checks.map((c) => c.youtubeId)).toEqual(['BBBBBBBBBBB', 'CCCCCCCCCCC']);
  });

  it(`checks at most ${MAX_CHECKS_PER_RUN} videos per run, least recently checked first`, async () => {
    const h = setup();
    const many = Array.from({ length: MAX_CHECKS_PER_RUN + 5 }, (_, i) =>
      withVideo({ ...stretches[0]!, id: `ex-${i}` }, `vid${String(i).padStart(8, '0')}`),
    );
    await checkVideos(h.env, many);
    expect(h.oembedCalls).toHaveLength(MAX_CHECKS_PER_RUN);
    h.oembedCalls.length = 0;
    await checkVideos(h.env, many);
    expect(h.oembedCalls.slice(0, 5).map((u) => /v%3D(vid\d+)/.exec(u)![1])).toEqual(
      [40, 41, 42, 43, 44].map((i) => `vid${String(i).padStart(8, '0')}`),
    );
  });

  it('exposes broken videos to the app until the exercise is re-curated', async () => {
    const h = setup();
    h.oembed['BBBBBBBBBBB'] = 404;
    await checkVideos(h.env, catalog);
    expect(await brokenVideoIds(h.env.DB, catalog)).toEqual([catalog[1]!.id]);
    const recurated = catalog.map((s, i) => (i === 1 ? withVideo(s, 'DDDDDDDDDDD') : s));
    expect(await brokenVideoIds(h.env.DB, recurated)).toEqual([]);
  });

  it('/checkvideos runs the check from the admin chat', async () => {
    const h = setup();
    await h.webhook({ message: { chat: { id: 4242 }, text: '/checkvideos' } });
    expect(String(h.telegram.at(-1)!.body.text)).toMatch(/^Toate video-urile sunt ok \(\d+ verificate\)\.$/);
  });
});
