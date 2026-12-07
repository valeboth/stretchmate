import { useState } from 'react';
import { DynamicKindIcon, StaticKindIcon } from '../components/Icons';
import { Button, Page, TopBar, ZoneTags } from '../components/ui';
import { ro } from '../i18n/ro';
import { exercise, formatItemDuration, formatMinutes, totalSec, zoneLabels, type Session } from '../lib/session';

type Props = {
  session: Session;
  onSwap: (position: number) => Promise<boolean>;
  onStart: () => void;
  onBack: () => void;
};

export function PresentationScreen({ session, onSwap, onStart, onBack }: Props) {
  const [busy, setBusy] = useState<number | null>(null);
  const [exhausted, setExhausted] = useState<Set<number>>(new Set());

  async function swap(position: number) {
    setBusy(position);
    const ok = await onSwap(position);
    setBusy(null);
    if (!ok) setExhausted((s) => new Set(s).add(position));
  }

  return (
    <Page
      footer={
        <Button onClick={onStart} className="w-full">
          {ro.presentation.start}
        </Button>
      }
    >
      <TopBar title={ro.home.modes[session.mode].title} onBack={onBack} />

      <div className="flex items-end justify-between">
        <h2 className="text-2xl font-semibold">{ro.presentation.title}</h2>
        <span className="text-sm text-muted">{ro.presentation.total(formatMinutes(totalSec(session.items)))}</span>
      </div>

      {session.warnings.map((w) => (
        <p key={w} className="rounded-2xl bg-surface px-4 py-3 text-sm text-muted">
          {ro.warnings[w]}
        </p>
      ))}

      <ol className="flex flex-col gap-3">
        {session.items.map((item, i) => {
          const ex = exercise(item.exerciseId);
          return (
            <li key={item.position} className="flex items-center gap-3 rounded-2xl bg-surface p-3">
              <span className="relative flex size-14 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-brand-light">
                {ex.kind === 'dynamic' ? <DynamicKindIcon /> : <StaticKindIcon />}
                <span className="absolute -left-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-bg text-xs font-semibold text-muted">
                  {i + 1}
                </span>
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold leading-snug">{ex.name.en}</span>
                <ZoneTags names={zoneLabels(item.forZones)} />
                <span className="text-xs text-muted">{formatItemDuration(item)}</span>
              </div>
              {exhausted.has(item.position) ? (
                <span className="w-20 text-right text-xs text-muted">{ro.presentation.noAlternatives}</span>
              ) : (
                <button
                  onClick={() => swap(item.position)}
                  disabled={busy !== null}
                  className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-semibold text-brand-light hover:bg-surface-2 disabled:opacity-50"
                >
                  {ro.presentation.swap}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </Page>
  );
}
