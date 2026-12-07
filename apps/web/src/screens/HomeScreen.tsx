import type { Mode } from '@stretchmate/content';
import { useRef, useState } from 'react';
import { ModeArt } from '../components/ModeArt';
import { Logo } from '../components/ui';
import { ro } from '../i18n/ro';
import type { Me } from '../lib/api';

const ORDER: Mode[] = ['daily', 'before', 'after', 'desk'];

export function HomeScreen({ me, onStart }: { me: Me; onStart: (mode: Mode) => void }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    if (!card) return;
    setActive(Math.round(el.scrollLeft / (card.offsetWidth + 16)));
  };

  const goTo = (index: number) => {
    const el = track.current;
    const card = el?.children[index] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 16, behavior: 'smooth' });
  };

  return (
    <div className="flex flex-1 flex-col gap-5 pt-4">
      <Logo className="mx-auto h-6 w-auto" />
      <div className="flex items-center justify-between px-5">
        <h1 className="text-3xl font-semibold">{ro.home.greeting(me.displayName)}</h1>
        {me.streak.current > 0 && (
          <span className="rounded-full bg-surface px-3 py-1 text-sm font-semibold" aria-label={ro.history.currentStreak(me.streak.current)}>
            🔥 {me.streak.current}
          </span>
        )}
      </div>
      <div
        ref={track}
        onScroll={onScroll}
        className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2"
      >
        {ORDER.map((mode) => (
          <button
            key={mode}
            onClick={() => onStart(mode)}
            className="relative aspect-[3/4.3] w-[78%] shrink-0 snap-center overflow-hidden rounded-[28px] text-left shadow-lg transition active:scale-[0.99] sm:w-72"
          >
            <ModeArt mode={mode} className="absolute inset-0 h-full w-full" />
            <span className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-1 text-center">
              <span className="text-3xl font-semibold text-white">{ro.home.modes[mode].title}</span>
              <span className="text-sm text-white/80">{ro.home.modes[mode].subtitle}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex justify-center gap-2" role="tablist" aria-label={ro.profile.tabHome}>
        {ORDER.map((mode, i) => (
          <button
            key={mode}
            role="tab"
            aria-selected={active === i}
            aria-label={ro.home.modes[mode].title}
            onClick={() => goTo(i)}
            className="flex size-6 items-center justify-center"
          >
            <span className={`h-1.5 rounded-full transition-all ${active === i ? 'w-5 bg-text' : 'w-1.5 bg-muted/50'}`} />
          </button>
        ))}
      </div>
    </div>
  );
}
