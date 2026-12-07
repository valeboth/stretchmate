import { z } from 'zod';
import { ZONE_IDS, type ZoneId } from './zones';

export type GymExercise = {
  id: string;
  name: string;
  primary: ZoneId[];
  secondary: ZoneId[];
};

export type GymAlias = { alias: string; id: string };

export const gymExercisesSchema = z
  .array(
    z
      .object({
        id: z.string().min(1),
        name: z.string().min(1),
        primary: z.array(z.enum(ZONE_IDS)).min(1),
        secondary: z.array(z.enum(ZONE_IDS)),
      })
      .strict(),
  )
  .superRefine((list, ctx) => {
    const seen = new Set<string>();
    list.forEach((g, i) => {
      if (seen.has(g.id)) ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `duplicate id "${g.id}"` });
      seen.add(g.id);
    });
  });

export const gymAliasesSchema = z.array(z.object({ alias: z.string().trim().min(1), id: z.string().min(1) }).strict());
