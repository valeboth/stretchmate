import { ACTIVITY_IDS, gymExercises, type ActivityId, type Mode, type ZoneId } from '@stretchmate/content';
import { computeTargetWeights } from '@stretchmate/generator';
import { useState } from 'react';
import { ro } from '../i18n/ro';
import type { Targets } from '../lib/session';
import { BodyMap } from './BodyMap';
import { GymSearch } from './GymSearch';
import { Chip } from './ui';

type Tab = 'body' | 'gym' | 'activity';

const toggle = <T,>(list: readonly T[], item: T): T[] =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

export function targetZones(mode: Mode, targets: Targets): ZoneId[] {
  const weights = computeTargetWeights({
    mode,
    input: targets,
    history: { today: '', exposures: [], recentSessions: [] },
    latestTest: null,
    catalog: { stretches: [], gymExercises },
  });
  return (Object.entries(weights) as [ZoneId, number][])
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([z]) => z);
}

export function TargetPicker({
  mode,
  targets,
  onChange,
}: {
  mode: Mode;
  targets: Targets;
  onChange: (targets: Targets) => void;
}) {
  const [tab, setTab] = useState<Tab>('body');
  const zones = targetZones(mode, targets);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">{ro.targets.title}</h2>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-ink/5 p-1 dark:bg-paper/10" role="tablist">
        {(['body', 'gym', 'activity'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-11 rounded-md px-1 text-sm font-semibold ${tab === t ? 'bg-white text-ink shadow-sm dark:bg-ink dark:text-paper' : 'opacity-70'}`}
          >
            {ro.targets.tabs[t]}
          </button>
        ))}
      </div>

      {tab === 'body' && (
        <BodyMap
          mode="select"
          selected={targets.zones}
          onToggle={(zone) => onChange({ ...targets, zones: toggle(targets.zones, zone) })}
        />
      )}
      {tab === 'gym' && (
        <GymSearch
          selected={targets.gymExerciseIds}
          onAdd={(id) => onChange({ ...targets, gymExerciseIds: [...targets.gymExerciseIds, id] })}
          onRemove={(id) => onChange({ ...targets, gymExerciseIds: targets.gymExerciseIds.filter((x) => x !== id) })}
        />
      )}
      {tab === 'activity' && (
        <div className="grid grid-cols-3 gap-2">
          {ACTIVITY_IDS.map((a: ActivityId) => (
            <Chip
              key={a}
              selected={targets.activities.includes(a)}
              onClick={() => onChange({ ...targets, activities: toggle(targets.activities, a) })}
            >
              {ro.activities[a]}
            </Chip>
          ))}
        </div>
      )}

      <p className="rounded-lg bg-ink/5 px-3 py-2 text-sm dark:bg-paper/10" aria-live="polite">
        {zones.length > 0 ? ro.targets.summary(zones.map((z) => ro.zones[z]).join(', ')) : ro.targets.noTargets}
      </p>
    </section>
  );
}
