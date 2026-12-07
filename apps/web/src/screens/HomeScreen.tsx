import type { Mode } from '@stretchmate/content';
import { Button, Logo } from '../components/ui';
import { ro } from '../i18n/ro';
import type { Me } from '../lib/api';

const AVAILABLE: Record<Mode, boolean> = { daily: true, before: false, after: false, desk: true };
const ORDER: Mode[] = ['daily', 'before', 'after', 'desk'];

export function HomeScreen({ me, onStart, onLogout }: { me: Me; onStart: (mode: Mode) => void; onLogout: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 py-6">
      <header className="flex items-center justify-between">
        <Logo />
      </header>
      <h1 className="text-xl font-semibold">{ro.home.greeting(me.displayName)}</h1>
      <div className="grid gap-3">
        {ORDER.map((mode) => {
          const text = ro.home.modes[mode];
          const enabled = AVAILABLE[mode];
          return (
            <button
              key={mode}
              disabled={!enabled}
              onClick={() => onStart(mode)}
              className="flex min-h-20 flex-col items-start justify-center rounded-2xl bg-brand px-5 py-4 text-left text-white shadow-sm transition active:scale-[0.99] disabled:bg-ink/10 disabled:text-ink/50 disabled:shadow-none dark:disabled:bg-paper/10 dark:disabled:text-paper/50"
            >
              <span className="text-xl font-semibold">{text.title}</span>
              <span className="text-sm opacity-90">{enabled ? text.subtitle : `${text.subtitle} · ${ro.home.soon}`}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-auto">
        <Button variant="ghost" onClick={onLogout}>
          {ro.home.logout}
        </Button>
      </div>
    </main>
  );
}
