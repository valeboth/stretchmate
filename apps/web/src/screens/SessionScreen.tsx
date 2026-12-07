import { useState } from 'react';
import { Button, Dialog } from '../components/ui';
import { ro } from '../i18n/ro';
import { playGong, unlockAudio } from '../lib/gong';
import { exercise, formatClock, formatItemDuration, zoneNames, type Session, type SessionItem } from '../lib/session';
import { useTimer } from '../lib/useTimer';
import { vibrate } from '../lib/vibrate';
import { acquireWakeLock, releaseWakeLock } from '../lib/wakeLock';

type Props = {
  session: Session;
  onSwap: (position: number) => Promise<boolean>;
  onFinished: (completedPositions: number[]) => void;
  onAbandon: () => void;
};

export function SessionScreen({ session, onSwap, onFinished, onAbandon }: Props) {
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const item = session.items[index]!;

  const handleDone = () => {
    const done = [...completed, item.position];
    setCompleted(done);
    if (index + 1 >= session.items.length) onFinished(done);
    else setIndex(index + 1);
  };

  return (
    <>
      <ExerciseCard
        key={`${index}:${item.exerciseId}`}
        item={item}
        index={index}
        total={session.items.length}
        onSwap={onSwap}
        onDone={handleDone}
        onAbandon={() => setConfirmAbandon(true)}
      />
      {confirmAbandon && (
        <Dialog
          title={ro.card.abandonTitle}
          body={ro.card.abandonBody}
          confirmLabel={ro.card.abandonConfirm}
          cancelLabel={ro.common.cancel}
          onConfirm={() => {
            releaseWakeLock();
            onAbandon();
          }}
          onCancel={() => setConfirmAbandon(false)}
        />
      )}
    </>
  );
}

type CardProps = {
  item: SessionItem;
  index: number;
  total: number;
  onSwap: (position: number) => Promise<boolean>;
  onDone: () => void;
  onAbandon: () => void;
};

function ExerciseCard({ item, index, total, onSwap, onDone, onAbandon }: CardProps) {
  const ex = exercise(item.exerciseId);
  const [side, setSide] = useState<'left' | 'right'>('left');
  const [started, setStarted] = useState(false);
  const [swapState, setSwapState] = useState<'idle' | 'busy' | 'exhausted'>('idle');

  const timer = useTimer(item.durationSec, () => {
    playGong();
    vibrate(300);
    releaseWakeLock();
    if (item.bilateral && side === 'left') {
      setSide('right');
      timer.reset(item.durationSec);
    } else {
      onDone();
    }
  });

  const start = () => {
    void unlockAudio();
    acquireWakeLock();
    setStarted(true);
    timer.start();
  };

  const swap = async () => {
    setSwapState('busy');
    const ok = await onSwap(item.position);
    if (!ok) setSwapState('exhausted');
  };

  const active = timer.state === 'running' || timer.state === 'paused';
  const sideLabel = item.bilateral ? (side === 'left' ? ro.card.leftSide : ro.card.rightSide) : null;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 py-6">
      <header className="flex items-center justify-between text-sm">
        <span className="font-semibold opacity-70">{ro.card.progress(index + 1, total)}</span>
        <button onClick={onAbandon} className="min-h-11 px-2 font-medium text-red-700 dark:text-red-300">
          {ro.card.abandon}
        </button>
      </header>

      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{ex.name.ro}</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-brand/10 px-3 py-1 text-brand dark:bg-brand-light/15 dark:text-brand-light">
            {ro.card.forZones(zoneNames(item.forZones))}
          </span>
          <span className="rounded-full bg-ink/5 px-3 py-1 dark:bg-paper/10">{formatItemDuration(item)}</span>
        </div>
      </div>

      {sideLabel && (
        <p className="text-lg font-semibold text-brand dark:text-brand-light" aria-live="polite">
          {side === 'right' && !active ? ro.card.nowRightSide : sideLabel}
        </p>
      )}

      {active ? (
        <section className="flex flex-1 flex-col items-center justify-center gap-8">
          <p className="text-8xl font-semibold tabular-nums" role="timer" aria-live="off">
            {formatClock(timer.remainingMs / 1000)}
          </p>
          {timer.state === 'running' ? (
            <Button
              onClick={() => {
                timer.pause();
                releaseWakeLock();
              }}
              className="w-40"
            >
              {ro.card.pause}
            </Button>
          ) : (
            <Button
              onClick={() => {
                acquireWakeLock();
                timer.resume();
              }}
              className="w-40"
            >
              {ro.card.resume}
            </Button>
          )}
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide opacity-60">{ro.card.steps}</h2>
            <ol className="flex list-decimal flex-col gap-1 pl-5">
              {ex.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
          {ex.cues.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide opacity-60">{ro.card.cues}</h2>
              <ul className="flex list-disc flex-col gap-1 pl-5">
                {ex.cues.map((cue) => (
                  <li key={cue}>{cue}</li>
                ))}
              </ul>
            </section>
          )}
          <div className="mt-auto flex flex-col gap-2">
            <Button onClick={start}>{ro.card.start}</Button>
            {!started &&
              (swapState === 'exhausted' ? (
                <p className="text-center text-sm opacity-60">{ro.presentation.noAlternatives}</p>
              ) : (
                <Button variant="ghost" onClick={swap} disabled={swapState === 'busy'}>
                  {ro.card.swap}
                </Button>
              ))}
          </div>
        </>
      )}
    </main>
  );
}
