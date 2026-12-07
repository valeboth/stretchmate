import {
  stretches,
  type ActivityId,
  type Equipment,
  type Intensity,
  type Mode,
  type Stretch,
  type ZoneId,
} from '@stretchmate/content';
import { ro } from '../i18n/ro';

export type SessionItem = {
  position: number;
  exerciseId: string;
  durationSec: number;
  bilateral: boolean;
  forZones: ZoneId[];
};

export type Session = {
  id: string;
  mode: Mode;
  minutes: number;
  totalSec: number;
  warnings: (keyof typeof ro.warnings)[];
  items: SessionItem[];
};

export type Targets = { zones: ZoneId[]; gymExerciseIds: string[]; activities: ActivityId[] };

export type NewSession = { mode: Mode; minutes: number; equipment: Equipment[]; intensity?: Intensity; input?: Targets };

const byId = new Map(stretches.map((s) => [s.id, s]));

export function exercise(id: string): Stretch {
  const s = byId.get(id);
  if (!s) throw new Error(`Unknown exercise ${id}`);
  return s;
}

export const itemCost = (item: Pick<SessionItem, 'durationSec' | 'bilateral'>) =>
  item.bilateral ? item.durationSec * 2 : item.durationSec;

export const totalSec = (items: SessionItem[]) => items.reduce((acc, i) => acc + itemCost(i), 0);

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatMinutes(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
}

export function formatItemDuration(item: Pick<SessionItem, 'durationSec' | 'bilateral'>): string {
  return item.bilateral ? `2 × ${item.durationSec} s` : `${item.durationSec} s`;
}

export const zoneNames = (zones: readonly ZoneId[]) => zones.map((z) => ro.zones[z]).join(', ');

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const zoneLabels = (zones: readonly ZoneId[]) => zones.map((z) => capitalize(ro.zones[z]));

export function localDateAndTz(): { localDate: string; tz: string } {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const localDate = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
  return { localDate, tz };
}
