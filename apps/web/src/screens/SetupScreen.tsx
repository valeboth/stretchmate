import { DESK_EQUIPMENT, EQUIPMENT, MINUTES, type Equipment, type Minutes, type Mode, type SensitiveArea } from '@stretchmate/content';
import { useState } from 'react';
import { TargetPicker, targetZones } from '../components/TargetPicker';
import { Button, Chip, ErrorText } from '../components/ui';
import { ro } from '../i18n/ro';
import type { NewSession, Targets } from '../lib/session';

type Props = {
  mode: Mode;
  avoidAreas: SensitiveArea[];
  onGenerate: (request: NewSession) => Promise<string | null>;
  onBack: () => void;
};

const EMPTY_TARGETS: Targets = { zones: [], gymExerciseIds: [], activities: [] };

export function SetupScreen({ mode, avoidAreas, onGenerate, onBack }: Props) {
  const isDesk = mode === 'desk';
  const needsTargets = mode === 'before' || mode === 'after';
  const [minutes, setMinutes] = useState<Minutes | null>(isDesk ? 3 : null);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [nothing, setNothing] = useState(false);
  const [targets, setTargets] = useState<Targets>(EMPTY_TARGETS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const options = isDesk ? DESK_EQUIPMENT : EQUIPMENT;
  const hasTargets = !needsTargets || targetZones(mode, targets).length > 0;
  const ready = minutes !== null && (nothing || equipment.length > 0) && hasTargets;

  const toggle = (item: Equipment) => {
    setNothing(false);
    setEquipment((current) => (current.includes(item) ? current.filter((e) => e !== item) : [...current, item]));
  };

  async function generate() {
    if (minutes === null) return;
    setBusy(true);
    setError('');
    const failure = await onGenerate({
      mode,
      minutes,
      equipment: nothing ? [] : equipment,
      ...(needsTargets ? { input: targets } : {}),
    });
    setBusy(false);
    if (failure) setError(failure);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 py-6">
      <header className="flex items-center gap-3">
        <Button variant="ghost" onClick={onBack}>
          ← {ro.common.back}
        </Button>
        <h1 className="text-xl font-semibold">{ro.home.modes[mode].title}</h1>
      </header>

      {!isDesk && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">{ro.setup.timeTitle}</h2>
          <div className="grid grid-cols-3 gap-2">
            {MINUTES.map((m) => (
              <Chip key={m} selected={minutes === m} onClick={() => setMinutes(m)}>
                {ro.setup.minutes(m)}
              </Chip>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{ro.setup.equipmentTitle}</h2>
        <div className="flex flex-wrap gap-2">
          <Chip
            selected={nothing}
            onClick={() => {
              setNothing(!nothing);
              setEquipment([]);
            }}
          >
            {ro.setup.none}
          </Chip>
          {options.map((item) => (
            <Chip key={item} selected={equipment.includes(item)} onClick={() => toggle(item)}>
              {ro.equipment[item]}
            </Chip>
          ))}
        </div>
      </section>

      {needsTargets && <TargetPicker mode={mode} targets={targets} onChange={setTargets} />}

      {avoidAreas.length > 0 && (
        <p className="text-sm opacity-70">{ro.setup.avoiding(avoidAreas.map((a) => ro.sensitiveAreas[a]).join(', '))}</p>
      )}

      <div className="mt-auto flex flex-col gap-3">
        <ErrorText>{error}</ErrorText>
        <Button onClick={generate} disabled={!ready || busy}>
          {ro.setup.generate}
        </Button>
      </div>
    </main>
  );
}
