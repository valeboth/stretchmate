import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { GymExercise, ZoneId } from '@stretchmate/content';

const SOURCE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const EXCLUDED_CATEGORIES = new Set(['stretching', 'cardio']);

const MUSCLE_TO_ZONE: Record<string, ZoneId> = {
  neck: 'neck',
  traps: 'upper_back',
  'middle back': 'upper_back',
  lats: 'lats',
  'lower back': 'lower_back',
  shoulders: 'shoulders',
  chest: 'chest',
  biceps: 'arms',
  triceps: 'arms',
  forearms: 'forearms',
  abdominals: 'core',
  adductors: 'hips',
  abductors: 'glutes',
  glutes: 'glutes',
  quadriceps: 'quads',
  hamstrings: 'hamstrings',
  calves: 'calves',
};

type SourceExercise = {
  id: string;
  name: string;
  category: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
};

function toZones(muscles: string[]): ZoneId[] {
  return [
    ...new Set(
      muscles.map((m) => {
        const zone = MUSCLE_TO_ZONE[m];
        if (!zone) throw new Error(`Unmapped muscle "${m}"`);
        return zone;
      }),
    ),
  ];
}

const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`Download failed: ${res.status}`);
const source = (await res.json()) as SourceExercise[];

const exercises: GymExercise[] = source
  .filter((e) => !EXCLUDED_CATEGORIES.has(e.category))
  .map((e) => {
    const primary = toZones(e.primaryMuscles);
    return {
      id: e.id,
      name: e.name,
      primary,
      secondary: toZones(e.secondaryMuscles).filter((z) => !primary.includes(z)),
    };
  })
  .filter((e) => e.primary.length > 0)
  .sort((a, b) => a.name.localeCompare(b.name));

const out = fileURLToPath(new URL('../packages/content/gym-exercises.json', import.meta.url));
writeFileSync(out, `[\n${exercises.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
console.log(`Wrote ${exercises.length} gym exercises to ${out}`);
