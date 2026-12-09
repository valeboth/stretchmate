import { z } from 'zod';
import { DURATIONS, EQUIPMENT, KINDS, MODES, POSITIONS, SENSITIVE_AREAS } from './vocab';
import { ZONE_IDS } from './zones';

const nonEmpty = z.string().trim().min(1);

export const videoSchema = z.object({
  youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  start: z.int().min(0),
  end: z.int().positive(),
  status: z.enum(['ok', 'broken', 'not_embeddable']),
  checkedAt: z.iso.date(),
});

export const stretchSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    name: z.object({ ro: nonEmpty, en: nonEmpty }),
    kind: z.enum(KINDS),
    modes: z.array(z.enum(MODES)).min(1),
    zones: z.object({
      primary: z.array(z.enum(ZONE_IDS)).min(1),
      secondary: z.array(z.enum(ZONE_IDS)),
    }),
    stresses: z.array(z.enum(SENSITIVE_AREAS)),
    equipment: z.array(z.enum(EQUIPMENT)),
    bilateral: z.boolean(),
    position: z.enum(POSITIONS),
    durationSec: z.union(DURATIONS.map((d) => z.literal(d))),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    steps: z.array(nonEmpty).min(1),
    cues: z.array(nonEmpty),
    feel: z.string().trim().min(1).max(120),
    video: videoSchema.nullable(),
  })
  .strict()
  .superRefine((s, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message });
    const dupes = (list: readonly string[]) => list.length !== new Set(list).size;

    if (dupes(s.modes)) issue('duplicate modes');
    if (dupes(s.equipment)) issue('duplicate equipment');
    if (dupes(s.stresses)) issue('duplicate stresses');
    if (dupes([...s.zones.primary, ...s.zones.secondary]))
      issue('a zone is listed twice (primary/secondary overlap or duplicate)');
    if (s.kind === 'dynamic' && s.modes.includes('after')) issue('dynamic exercise in "after"');
    if (s.kind === 'static' && s.modes.includes('before')) issue('static exercise in "before"');
    if (s.modes.includes('desk') && s.position === 'floor')
      issue('"desk" requires position standing or chair');
    if (s.video && s.video.end <= s.video.start) issue('video end must be after start');
  });

export type Stretch = z.infer<typeof stretchSchema>;
export type Video = z.infer<typeof videoSchema>;

export const stretchesSchema = z.array(stretchSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  list.forEach((s, i) => {
    if (seen.has(s.id)) ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `duplicate id "${s.id}"` });
    seen.add(s.id);
  });
});
