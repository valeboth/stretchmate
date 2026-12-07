import { ACTIVITY_IDS, gymExercises, type Mode, type ZoneId } from '@stretchmate/content';
import { computeTargetWeights } from '@stretchmate/generator';
import { useState } from 'react';
import { ro } from '../i18n/ro';
import { zoneLabels, type Targets } from '../lib/session';
import { BodyMap } from './BodyMap';
import { GymSearch } from './GymSearch';
import { OptionRow, Segmented } from './ui';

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
    <section className="flex flex-col gap-4">
      <Segmented
        value={tab}
        onChange={setTab}
        options={(['body', 'gym', 'activity'] as const).map((t) => ({ value: t, label: ro.targets.tabs[t] }))}
      />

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
        <div className="flex flex-col gap-3">
          {ACTIVITY_IDS.map((a) => (
            <OptionRow
              key={a}
              selected={targets.activities.includes(a)}
              onClick={() => onChange({ ...targets, activities: toggle(targets.activities, a) })}
              title={ro.activities[a]}
            />
          ))}
        </div>
      )}

      <p className="rounded-2xl bg-surface px-4 py-3 text-sm" aria-live="polite">
        {zones.length > 0 ? (
          <>
            <span className="text-muted">{ro.targets.summaryLabel} </span>
            {zoneLabels(zones).join(' • ')}
          </>
        ) : (
          <span className="text-muted">{ro.targets.noTargets}</span>
        )}
      </p>
    </section>
  );
}
