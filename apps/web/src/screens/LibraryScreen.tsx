import { EQUIPMENT, stretches, type Equipment, type Kind, type Stretch, type ZoneId } from '@stretchmate/content';
import { useMemo, useState } from 'react';
import { BodyMap } from '../components/BodyMap';
import { DynamicKindIcon, StaticKindIcon } from '../components/Icons';
import { VideoModal } from '../components/VideoModal';
import { Button, Chip, TopBar, ZoneTags } from '../components/ui';
import { ro } from '../i18n/ro';
import { formatItemDuration, zoneLabels } from '../lib/session';

type Filters = { query: string; zones: ZoneId[]; equipment: Equipment | 'none' | null; kind: Kind | null };
const EMPTY: Filters = { query: '', zones: [], equipment: null, kind: null };

const sorted = [...stretches].sort((a, b) => a.name.en.localeCompare(b.name.en));

function matches(s: Stretch, f: Filters): boolean {
  if (f.query && !s.name.en.toLowerCase().includes(f.query.trim().toLowerCase())) return false;
  if (f.zones.length > 0 && !s.zones.primary.some((z) => f.zones.includes(z))) return false;
  if (f.kind && s.kind !== f.kind) return false;
  if (f.equipment === 'none' && s.equipment.length > 0) return false;
  if (f.equipment && f.equipment !== 'none' && !s.equipment.includes(f.equipment)) return false;
  return true;
}

export function LibraryScreen({ brokenVideos, onBack }: { brokenVideos: readonly string[]; onBack: () => void }) {
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [open, setOpen] = useState<Stretch | null>(null);
  const results = useMemo(() => sorted.filter((s) => matches(s, filters)), [filters]);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  if (open) return <ExerciseDetail exercise={open} videoAvailable={!brokenVideos.includes(open.id)} onBack={() => setOpen(null)} />;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-8 pt-4">
      <TopBar title={ro.library.title} onBack={onBack} />

      <label className="flex flex-col gap-1.5 text-sm font-medium text-muted">
        {ro.library.search}
        <input
          type="search"
          value={filters.query}
          onChange={(e) => set({ query: e.target.value })}
          placeholder={ro.library.searchPlaceholder}
          className="min-h-12 rounded-2xl border border-line bg-surface px-4 text-base text-text outline-none placeholder:text-muted focus:border-brand-light focus:ring-2 focus:ring-brand-light/30"
        />
      </label>

      <section className="flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-widest text-muted">{ro.library.zone}</span>
        <BodyMap
          mode="select"
          selected={filters.zones}
          onToggle={(z) => set({ zones: filters.zones.includes(z) ? filters.zones.filter((x) => x !== z) : [...filters.zones, z] })}
        />
        <p className="rounded-2xl bg-surface px-4 py-3 text-sm">
          {filters.zones.length > 0 ? zoneLabels(filters.zones).join(' • ') : <span className="text-muted">{ro.library.zoneHint}</span>}
        </p>
      </section>

      <FilterRow label={ro.library.equipment}>
        <Chip selected={filters.equipment === null} onClick={() => set({ equipment: null })}>
          {ro.library.all}
        </Chip>
        <Chip selected={filters.equipment === 'none'} onClick={() => set({ equipment: filters.equipment === 'none' ? null : 'none' })}>
          {ro.library.noEquipment}
        </Chip>
        {EQUIPMENT.map((e) => (
          <Chip key={e} selected={filters.equipment === e} onClick={() => set({ equipment: filters.equipment === e ? null : e })}>
            {ro.equipment[e]}
          </Chip>
        ))}
      </FilterRow>

      <FilterRow label={ro.library.kind}>
        <Chip selected={filters.kind === null} onClick={() => set({ kind: null })}>
          {ro.library.all}
        </Chip>
        {(['static', 'dynamic'] as const).map((k) => (
          <Chip key={k} selected={filters.kind === k} onClick={() => set({ kind: filters.kind === k ? null : k })}>
            {ro.library.kinds[k]}
          </Chip>
        ))}
      </FilterRow>

      <div className="flex items-center justify-between">
        <span className="text-sm text-muted" aria-live="polite">
          {ro.library.results(results.length)}
        </span>
        {(filters.query !== '' || filters.zones.length > 0 || filters.equipment !== null || filters.kind !== null) && (
          <Button variant="ghost" onClick={() => setFilters(EMPTY)}>
            {ro.library.clear}
          </Button>
        )}
      </div>

      {results.length === 0 && <p className="text-sm text-muted">{ro.library.empty}</p>}
      <ul className="flex flex-col gap-2">
        {results.map((s) => (
          <li key={s.id}>
            <button onClick={() => setOpen(s)} className="flex w-full items-center gap-3 rounded-2xl bg-surface p-3 text-left hover:bg-surface-2">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-brand-light">
                {s.kind === 'dynamic' ? <DynamicKindIcon /> : <StaticKindIcon />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-semibold leading-snug">{s.name.en}</span>
                <ZoneTags names={zoneLabels(s.zones.primary)} />
              </span>
              {s.video?.status === 'ok' && <span className="text-xs text-brand-light">▶</span>}
              <span aria-hidden className="text-muted">›</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-widest text-muted">{label}</span>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">{children}</div>
    </div>
  );
}

function ExerciseDetail({ exercise: ex, videoAvailable, onBack }: { exercise: Stretch; videoAvailable: boolean; onBack: () => void }) {
  const [videoOpen, setVideoOpen] = useState(false);
  const video = videoAvailable && ex.video?.status === 'ok' ? ex.video : null;
  const item = { durationSec: ex.durationSec, bilateral: ex.bilateral };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-4 pb-8 pt-4">
      <TopBar title={ro.library.title} onBack={onBack} />
      <div className="flex flex-col gap-2">
        <h2 className="text-3xl font-semibold leading-tight">{ex.name.en}</h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <ZoneTags names={zoneLabels([...ex.zones.primary, ...ex.zones.secondary])} />
          <span className="text-sm text-muted">· {formatItemDuration(item)}</span>
        </div>
        <p className="font-medium text-brand-light">
          {ex.kind === 'static' ? ro.card.hold(ex.durationSec, ex.bilateral) : ro.card.move(ex.durationSec, ex.bilateral)}
        </p>
        <p className="text-sm">
          <span className="text-muted">{ro.card.feel}</span> {ex.feel}
        </p>
        <p className="text-sm text-muted">
          {ro.library.modes}: {ex.modes.map((m) => ro.home.modes[m].title).join(', ')} · {ro.library.difficulty(ex.difficulty)}
          {ex.equipment.length > 0 && ` · ${ex.equipment.map((e) => ro.equipment[e]).join(', ')}`}
        </p>
      </div>

      {video && (
        <Button variant="secondary" onClick={() => setVideoOpen(true)}>
          ▶ {ro.card.video}
        </Button>
      )}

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
      {videoOpen && video && <VideoModal video={video} title={ex.name.en} onClose={() => setVideoOpen(false)} />}
    </main>
  );
}
