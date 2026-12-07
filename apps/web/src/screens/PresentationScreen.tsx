import { useState } from 'react';
import { Button } from '../components/ui';
import { ro } from '../i18n/ro';
import { exercise, formatItemDuration, formatMinutes, totalSec, zoneNames, type Session } from '../lib/session';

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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 py-6">
      <header className="flex items-center gap-3">
        <Button variant="ghost" onClick={onBack}>
          ← {ro.common.back}
        </Button>
        <h1 className="text-xl font-semibold">{ro.presentation.title}</h1>
      </header>

      <p className="font-medium">{ro.presentation.total(formatMinutes(totalSec(session.items)))}</p>
      {session.warnings.map((w) => (
        <p key={w} className="rounded-lg bg-ink/5 px-3 py-2 text-sm opacity-80 dark:bg-paper/10">
          {ro.warnings[w]}
        </p>
      ))}

      <ol className="flex flex-col gap-2">
        {session.items.map((item) => {
          const ex = exercise(item.exerciseId);
          return (
            <li
              key={item.position}
              className="flex items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-sm dark:bg-paper/10"
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{ex.name.ro}</span>
                <span className="text-sm opacity-70">
                  {formatItemDuration(item)} · {zoneNames(item.forZones)}
                </span>
              </div>
              {exhausted.has(item.position) ? (
                <span className="max-w-24 text-right text-xs opacity-60">{ro.presentation.noAlternatives}</span>
              ) : (
                <button
                  onClick={() => swap(item.position)}
                  disabled={busy !== null}
                  className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-brand disabled:opacity-50 dark:text-brand-light"
                >
                  {ro.presentation.swap}
                </button>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-auto">
        <Button onClick={onStart} className="w-full">
          {ro.presentation.start}
        </Button>
      </div>
    </main>
  );
}
