import { useState } from 'react';
import { Button, Dialog, ZoneTags } from '../components/ui';
import { VideoModal } from '../components/VideoModal';
import { ro } from '../i18n/ro';
import { playGong, unlockAudio } from '../lib/gong';
import { exercise, formatClock, formatItemDuration, zoneLabels, type Session, type SessionItem } from '../lib/session';
import { useTimer } from '../lib/useTimer';
import { vibrate } from '../lib/vibrate';
import { acquireWakeLock, releaseWakeLock } from '../lib/wakeLock';

type Props = {
  session: Session;
  brokenVideos: readonly string[];
  onSwap: (position: number, easier?: boolean) => Promise<boolean>;
  onFinished: (completedPositions: number[]) => void;
  onAbandon: () => void;
};

export function SessionScreen({ session, brokenVideos, onSwap, onFinished, onAbandon }: Props) {
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const item = session.items[index]!;

  const isLast = index + 1 >= session.items.length;

  const advance = (done: number[]) => {
    releaseWakeLock();
    if (isLast) onFinished(done);
    else setIndex(index + 1);
  };

  const handleDone = () => {
    const done = completed.includes(item.position) ? completed : [...completed, item.position];
    setCompleted(done);
    advance(done);
  };

  const goBack = () => {
    releaseWakeLock();
    setIndex(index - 1);
  };

  return (
    <>
      <ExerciseCard
        key={`${index}:${item.exerciseId}`}
        item={item}
        index={index}
        total={session.items.length}
        videoAvailable={!brokenVideos.includes(item.exerciseId)}
        done={completed.includes(item.position)}
        isLast={isLast}
        onSwap={onSwap}
        onDone={handleDone}
        onPrevious={index > 0 ? goBack : undefined}
        onNext={() => advance(completed)}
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
  videoAvailable: boolean;
  done: boolean;
  isLast: boolean;
  onPrevious?: () => void;
  onNext: () => void;
  index: number;
  total: number;
  onSwap: (position: number, easier?: boolean) => Promise<boolean>;
  onDone: () => void;
  onAbandon: () => void;
};

function ExerciseCard({ item, videoAvailable, done, isLast, onPrevious, onNext, index, total, onSwap, onDone, onAbandon }: CardProps) {
  const ex = exercise(item.exerciseId);
  const [side, setSide] = useState<'left' | 'right'>('left');
  const [started, setStarted] = useState(false);
  const [swapState, setSwapState] = useState<'idle' | 'busy' | 'exhausted'>('idle');
  const [videoOpen, setVideoOpen] = useState(false);
  const video = videoAvailable && ex.video?.status === 'ok' ? ex.video : null;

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
    setVideoOpen(false);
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

  const [easierState, setEasierState] = useState<'idle' | 'busy' | 'none'>('idle');
  const makeEasier = async () => {
    setEasierState('busy');
    const ok = await onSwap(item.position, true);
    if (!ok) setEasierState('none');
  };

  const active = timer.state === 'running' || timer.state === 'paused';
  const sideLabel = item.bilateral ? (side === 'left' ? ro.card.leftSide : ro.card.rightSide) : null;

  const progress = 1 - timer.remainingMs / (item.durationSec * 1000);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
      <header className="flex items-center justify-between gap-3">
        <div
          className="flex flex-1 gap-1"
          role="progressbar"
          aria-label={ro.card.progress(index + 1, total)}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={index + 1}
        >
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full ${i < index ? 'bg-brand-light' : i === index ? 'bg-text' : 'bg-surface-2'}`} />
          ))}
        </div>
        <span className="text-sm font-semibold text-muted">{ro.card.progress(index + 1, total)}</span>
        <button onClick={onAbandon} aria-label={ro.card.abandon} className="flex size-11 items-center justify-center rounded-full text-xl text-muted hover:bg-surface">
          <span aria-hidden>✕</span>
        </button>
      </header>

      <nav className="-mt-2 flex items-center justify-between" aria-label={ro.card.progress(index + 1, total)}>
        <button
          onClick={onPrevious}
          disabled={!onPrevious}
          className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-muted hover:bg-surface disabled:opacity-30"
        >
          <span aria-hidden>‹</span> {ro.card.previous}
        </button>
        {done && <span className="rounded-full bg-brand/25 px-3 py-1 text-xs font-semibold text-brand-light">✓ {ro.card.done}</span>}
        <button onClick={onNext} className="flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-muted hover:bg-surface">
          {isLast ? ro.card.finish : ro.card.next} <span aria-hidden>›</span>
        </button>
      </nav>

      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold leading-tight">{ex.name.en}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ZoneTags names={zoneLabels(item.forZones)} />
          <span className="text-sm text-muted">· {formatItemDuration(item)}</span>
        </div>
        <p className="font-medium text-brand-light">
          {ex.kind === 'static' ? ro.card.hold(item.durationSec, item.bilateral) : ro.card.move(item.durationSec, item.bilateral)}
        </p>
        <p className="text-sm">
          <span className="text-muted">{ro.card.feel}</span> {ex.feel}
        </p>
        {ex.kind === 'static' && <p className="text-sm text-muted">{ro.card.breathe}</p>}
      </div>

      {sideLabel && (
        <p className="w-fit rounded-full bg-brand/25 px-4 py-1.5 text-sm font-semibold text-brand-light" aria-live="polite">
          {side === 'right' && !active ? ro.card.nowRightSide : sideLabel}
        </p>
      )}

      {active ? (
        <section className="flex flex-1 flex-col items-center justify-center gap-10">
          <div className="relative flex size-64 items-center justify-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="50" cy="50" r="46" fill="none" strokeWidth="4" className="stroke-surface-2" />
              <circle
                cx="50"
                cy="50"
                r="46"
                fill="none"
                strokeWidth="4"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - Math.min(1, Math.max(0, progress))}
                className="stroke-brand-light"
              />
            </svg>
            <p className="text-7xl font-semibold tabular-nums" role="timer" aria-live="off">
              {formatClock(timer.remainingMs / 1000)}
            </p>
          </div>
          {timer.state === 'running' ? (
            <Button
              variant="secondary"
              onClick={() => {
                timer.pause();
                releaseWakeLock();
              }}
              className="w-44"
            >
              {ro.card.pause}
            </Button>
          ) : (
            <Button
              onClick={() => {
                acquireWakeLock();
                timer.resume();
              }}
              className="w-44"
            >
              {ro.card.resume}
            </Button>
          )}
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-3xl bg-surface p-5">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">{ro.card.steps}</h2>
            <ol className="flex flex-col gap-3">
              {ex.steps.map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-muted">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </section>
          {ex.cues.length > 0 && (
            <section className="flex flex-col gap-2 rounded-3xl bg-surface p-5">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-muted">{ro.card.cues}</h2>
              <ul className="flex flex-col gap-1.5">
                {ex.cues.map((cue) => (
                  <li key={cue} className="leading-relaxed text-text/90">
                    {cue}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="mt-auto flex flex-col gap-2 pt-2">
            {video && (
              <Button variant="secondary" onClick={() => setVideoOpen(true)}>
                ▶ {ro.card.video}
              </Button>
            )}
            <Button onClick={start}>{ro.card.start}</Button>
            {!started &&
              (swapState === 'exhausted' ? (
                <p className="text-center text-sm text-muted">{ro.presentation.noAlternatives}</p>
              ) : (
                <Button variant="ghost" onClick={swap} disabled={swapState === 'busy'}>
                  {ro.card.swap}
                </Button>
              ))}
            {!started &&
              ex.difficulty > 1 &&
              (easierState === 'none' ? (
                <p className="text-center text-sm text-muted">{ro.card.noEasier}</p>
              ) : (
                <Button variant="ghost" onClick={makeEasier} disabled={easierState === 'busy'}>
                  {ro.card.tooHard}
                </Button>
              ))}
          </div>
        </>
      )}
      {videoOpen && video && (
        <VideoModal video={video} title={ex.name.en} onClose={() => setVideoOpen(false)} onStart={start} />
      )}
    </main>
  );
}
