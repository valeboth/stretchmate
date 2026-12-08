import {
  DESK_EQUIPMENT,
  EQUIPMENT,
  INTENSITIES,
  MINUTES,
  type Equipment,
  type Intensity,
  type Minutes,
  type Mode,
  type SensitiveArea,
} from '@stretchmate/content';
import { useState, type ReactNode } from 'react';
import {
  ClockIcon,
  EquipmentStepIcon,
  NoEquipmentIcon,
  TargetIcon,
  equipmentIcon,
  intensityIcon,
} from '../components/Icons';
import { ModeArt } from '../components/ModeArt';
import { TargetPicker, targetZones } from '../components/TargetPicker';
import { Button, ErrorText, OptionRow, Page, Tile, TopBar } from '../components/ui';
import { ro } from '../i18n/ro';
import type { NewSession, Targets } from '../lib/session';

type Step = 'intensity' | 'time' | 'equipment' | 'targets';

const STEPS: Record<Mode, Step[]> = {
  daily: ['intensity', 'time', 'equipment'],
  before: ['time', 'equipment', 'targets'],
  after: ['time', 'equipment', 'targets'],
  desk: ['equipment'],
};

const STEP_ICON: Record<Step, ReactNode> = {
  intensity: intensityIcon('standard'),
  time: <ClockIcon />,
  equipment: <EquipmentStepIcon />,
  targets: <TargetIcon />,
};

const STEP_TITLE: Record<Step, string> = {
  intensity: ro.steps.intensityTitle,
  time: ro.steps.timeTitle,
  equipment: ro.steps.equipmentTitle,
  targets: ro.steps.targetsTitle,
};

const EMPTY_TARGETS: Targets = { zones: [], gymExerciseIds: [], activities: [] };

type Props = {
  mode: Mode;
  avoidAreas: SensitiveArea[];
  onGenerate: (request: NewSession) => Promise<string | null>;
  onBack: () => void;
  onOpenSettings: () => void;
};

export function SetupScreen({ mode, avoidAreas, onGenerate, onBack, onOpenSettings }: Props) {
  const steps = STEPS[mode];
  const [index, setIndex] = useState(0);
  const [intensity, setIntensity] = useState<Intensity | null>(null);
  const [minutes, setMinutes] = useState<Minutes | null>(mode === 'desk' ? 3 : null);
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [nothing, setNothing] = useState(false);
  const [targets, setTargets] = useState<Targets>(EMPTY_TARGETS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const step = steps[index]!;
  const isLast = index === steps.length - 1;
  const valid: Record<Step, boolean> = {
    intensity: intensity !== null,
    time: minutes !== null,
    equipment: nothing || equipment.length > 0,
    targets: targetZones(mode, targets).length > 0,
  };

  const toggleEquipment = (item: Equipment) => {
    setNothing(false);
    setEquipment((current) => (current.includes(item) ? current.filter((e) => e !== item) : [...current, item]));
  };

  async function next() {
    if (!isLast) return setIndex(index + 1);
    if (minutes === null) return;
    setBusy(true);
    setError('');
    const failure = await onGenerate({
      mode,
      minutes,
      equipment: nothing ? [] : equipment,
      ...(mode === 'daily' && intensity ? { intensity } : {}),
      ...(mode === 'before' || mode === 'after' ? { input: targets } : {}),
    });
    setBusy(false);
    if (failure) setError(failure);
  }

  const back = () => (index === 0 ? onBack() : setIndex(index - 1));

  return (
    <Page
      footer={
        <div className="flex flex-col gap-3">
          <ErrorText>{error}</ErrorText>
          <Button onClick={next} disabled={!valid[step] || busy} className="w-full">
            {isLast ? ro.setup.generate : ro.steps.next}
          </Button>
        </div>
      }
    >
      <TopBar title={ro.home.modes[mode].title} onBack={back} />

      <section className="overflow-hidden rounded-3xl bg-surface">
        <div className="relative h-28">
          <ModeArt mode={mode} className="absolute inset-0 h-full w-full" />
          <div className="absolute bottom-3 left-4 flex flex-col">
            <span className="text-sm text-white/80">{ro.home.modes[mode].title}</span>
            <span className="text-lg font-semibold text-white">{ro.home.modes[mode].subtitle}</span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="text-sm text-muted">{ro.steps.adaptedTo}</span>
          <ol className="flex gap-2">
            {steps.map((s, i) => (
              <li
                key={s}
                aria-current={i === index ? 'step' : undefined}
                className={`flex size-10 items-center justify-center rounded-xl [&_svg]:size-5 ${
                  i === index ? 'bg-brand/30 text-brand-light' : i < index ? 'text-text' : 'text-muted/60'
                }`}
              >
                {STEP_ICON[s]}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <h2 className="flex items-center gap-3 text-lg font-semibold">
        <span className="text-muted [&_svg]:size-6">{STEP_ICON[step]}</span>
        {STEP_TITLE[step]}
      </h2>

      {step === 'intensity' && (
        <div className="flex flex-col gap-3">
          {INTENSITIES.map((i) => (
            <OptionRow
              key={i}
              selected={intensity === i}
              onClick={() => setIntensity(i)}
              title={ro.intensity[i].title}
              description={ro.intensity[i].description}
              icon={intensityIcon(i)}
            />
          ))}
        </div>
      )}

      {step === 'time' && (
        <div className="flex flex-col gap-3">
          {MINUTES.map((m) => (
            <OptionRow key={m} selected={minutes === m} onClick={() => setMinutes(m)} title={ro.setup.minutes(m)} />
          ))}
        </div>
      )}

      {step === 'equipment' && (
        <div className="grid grid-cols-3 gap-x-4 gap-y-5">
          <Tile
            selected={nothing}
            label={ro.setup.noEquipment}
            icon={<NoEquipmentIcon />}
            onClick={() => {
              setNothing(!nothing);
              setEquipment([]);
            }}
          />
          {(mode === 'desk' ? DESK_EQUIPMENT : EQUIPMENT).map((item) => (
            <Tile
              key={item}
              selected={equipment.includes(item)}
              label={ro.equipment[item]}
              icon={equipmentIcon(item)}
              onClick={() => toggleEquipment(item)}
            />
          ))}
        </div>
      )}

      {step === 'targets' && <TargetPicker mode={mode} targets={targets} onChange={setTargets} />}

      {avoidAreas.length > 0 && (
        <p className="text-sm text-muted">
          {ro.setup.avoiding(avoidAreas.map((a) => ro.sensitiveAreas[a]).join(', '))} ·{' '}
          <button onClick={onOpenSettings} className="font-semibold text-brand-light underline-offset-4 hover:underline">
            {ro.setup.changeAvoid}
          </button>
        </p>
      )}
    </Page>
  );
}
