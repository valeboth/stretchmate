import { stretches, type Mode, type SensitiveArea } from '@stretchmate/content';
import { useRef, useState } from 'react';
import { ModeArt } from '../components/ModeArt';
import { Button, Logo } from '../components/ui';
import { ro } from '../i18n/ro';
import type { Me } from '../lib/api';
import { localDateAndTz } from '../lib/session';

const BANNER_KEY = 'sm.testBannerHiddenUntil';
const HIDE_DAYS = 7;

function bannerHidden(today: string): boolean {
  try {
    const until = localStorage.getItem(BANNER_KEY);
    return !!until && until > today;
  } catch {
    return false;
  }
}

function hideBanner(today: string) {
  try {
    const d = new Date(Date.parse(`${today}T00:00:00Z`) + HIDE_DAYS * 86_400_000).toISOString().slice(0, 10);
    localStorage.setItem(BANNER_KEY, d);
  } catch {
    // Without storage the banner simply shows again next time.
  }
}

const ORDER: Mode[] = ['daily', 'before', 'after', 'desk'];

type Props = {
  me: Me;
  onStart: (mode: Mode) => void;
  onTakeTest: () => void;
  onOpenLibrary: () => void;
  onAvoidAnswer: (area: SensitiveArea, stillAvoiding: boolean) => void;
};

export function HomeScreen({ me, onStart, onTakeTest, onOpenLibrary, onAvoidAnswer }: Props) {
  const [active, setActive] = useState(0);
  const today = localDateAndTz().localDate;
  const [showTestBanner, setShowTestBanner] = useState(() => me.testDue && !bannerHidden(today));
  const avoidArea = me.avoidToConfirm as SensitiveArea | null;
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
      {me.week.activeDays > 0 && <p className="-mt-3 px-5 text-sm text-muted">{ro.home.week(me.week.activeDays, me.week.minutes)}</p>}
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
        <button
          onClick={onOpenLibrary}
          className="relative aspect-[3/4.3] w-[78%] shrink-0 snap-center overflow-hidden rounded-[28px] text-left shadow-lg transition active:scale-[0.99] sm:w-72"
        >
          <ModeArt mode="library" className="absolute inset-0 h-full w-full" />
          <span className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-1 text-center">
            <span className="text-3xl font-semibold text-white">{ro.library.title}</span>
            <span className="text-sm text-white/80">{ro.library.subtitle(stretches.length)}</span>
          </span>
        </button>
      </div>
      <div className="-my-3 flex justify-center" role="tablist" aria-label={ro.tabs.home}>
        {[...ORDER, 'library' as const].map((mode, i) => (
          <button
            key={mode}
            role="tab"
            aria-selected={active === i}
            aria-label={mode === 'library' ? ro.library.title : ro.home.modes[mode].title}
            onClick={() => goTo(i)}
            className="flex size-11 items-center justify-center"
          >
            <span className={`h-1.5 rounded-full transition-all ${active === i ? 'w-5 bg-text' : 'w-1.5 bg-muted/50'}`} />
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 px-4 pb-2">
        {avoidArea && (
          <section className="flex flex-col gap-3 rounded-3xl bg-surface p-5" aria-live="polite">
            <p className="font-semibold">{ro.settings.avoidQuestion(ro.settings.avoidAreasArticulated[avoidArea])}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => onAvoidAnswer(avoidArea, true)}>
                {ro.settings.avoidYes}
              </Button>
              <Button variant="secondary" onClick={() => onAvoidAnswer(avoidArea, false)}>
                {ro.settings.avoidNo}
              </Button>
            </div>
          </section>
        )}
        {showTestBanner && (
          <section className="flex flex-col gap-3 rounded-3xl border border-brand-light/40 bg-brand/20 p-5">
            <div className="flex flex-col gap-1">
              <p className="font-semibold">{ro.tests.bannerTitle}</p>
              <p className="text-sm text-muted">{ro.tests.bannerBody}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={onTakeTest}>{ro.tests.start}</Button>
              <Button
                variant="secondary"
                onClick={() => {
                  hideBanner(today);
                  setShowTestBanner(false);
                }}
              >
                {ro.tests.bannerDismiss}
              </Button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
