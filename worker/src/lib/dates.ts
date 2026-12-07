import { z } from 'zod';

const isoDate = z.iso.date();

// The client sends its own local date so "today" follows the user's time zone, not UTC.
export function localDateParam(value: string | undefined): string {
  const parsed = isoDate.safeParse(value);
  return parsed.success ? parsed.data : new Date().toISOString().slice(0, 10);
}
