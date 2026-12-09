import { MOBILITY_TEST_IDS, MOBILITY_TEST_ZONES, type MobilityResults, type MobilityScore } from '@stretchmate/content';
import { useEffect, useState } from 'react';
import { Button, ErrorText, OptionRow, TopBar } from '../components/ui';
import { ro } from '../i18n/ro';
import { api } from '../lib/api';
import { zoneLabels } from '../lib/session';

type SavedTest = { id: string; takenAt: string; results: Required<MobilityResults> };

const SCORE_CLASS: Record<MobilityScore, string> = {
  1: 'bg-danger/70',
  2: 'bg-amber-300/80',
  3: 'bg-brand-light',
};

const formatDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${Number(d)} ${ro.history.months[Number(m) - 1]!.slice(0, 3).toLowerCase()} ${y}`;
};

export function TestsScreen({ startImmediately, onSaved }: { startImmediately?: boolean; onSaved: () => void }) {
  const [tests, setTests] = useState<SavedTest[] | null>(null);
  const [error, setError] = useState(false);
  const [taking, setTaking] = useState(!!startImmediately);
  const [justSaved, setJustSaved] = useState(false);

  const load = () =>
    api<{ tests: SavedTest[] }>('/tests').then((res) => {
      if (res.ok && res.data) setTests(res.data.tests);
      else setError(true);
    });

  useEffect(() => {
    void load();
  }, []);

  if (taking) {
    return (
      <TestFlow
        onCancel={() => setTaking(false)}
        onSaved={() => {
          setTaking(false);
          setJustSaved(true);
          void load();
          onSaved();
        }}
      />
    );
  }

  const chronological = [...(tests ?? [])].reverse();

  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pt-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold">{ro.tests.title}</h1>
        <p className="text-sm text-muted">{ro.tests.intro}</p>
      </div>
      {justSaved && (
        <p role="status" className="rounded-2xl bg-brand/25 px-4 py-3 text-sm text-brand-light">
          {ro.tests.saved}
        </p>
      )}
      <Button onClick={() => setTaking(true)}>{ro.tests.start}</Button>
      {error && <ErrorText>{ro.common.genericError}</ErrorText>}
      {tests && (
        <p className="text-sm text-muted">{tests[0] ? ro.tests.lastTaken(formatDate(tests[0].takenAt)) : ro.tests.never}</p>
      )}
      <ul className="flex flex-col gap-3 pb-4">
        {MOBILITY_TEST_IDS.map((id) => {
          const latest = tests?.[0]?.results[id];
          const previous = tests?.[1]?.results[id];
          const trend = latest && previous ? Math.sign(latest - previous) : null;
          return (
            <li key={id} className="flex flex-col gap-2 rounded-2xl bg-surface p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">{ro.tests.defs[id].name}</span>
                {latest && (
                  <span className="flex items-center gap-2 text-sm text-muted">
                    {trend !== null && (
                      <span
                        aria-label={trend > 0 ? ro.tests.better : trend < 0 ? ro.tests.worse : ro.tests.same}
                        className={trend > 0 ? 'text-brand-light' : trend < 0 ? 'text-danger' : 'text-muted'}
                      >
                        {trend > 0 ? '↑' : trend < 0 ? '↓' : '='}
                      </span>
                    )}
                    {ro.tests.scoreLabels[latest]}
                  </span>
                )}
              </div>
              <span className="text-xs text-muted">{ro.tests.zones(zoneLabels(MOBILITY_TEST_ZONES[id]).join(' • '))}</span>
              {chronological.length > 0 && (
                <div className="flex items-end gap-1.5" aria-label={chronological.map((t) => ro.tests.scoreLabels[t.results[id]]).join(', ')}>
                  {chronological.map((t) => (
                    <span
                      key={t.id}
                      title={formatDate(t.takenAt)}
                      className={`w-4 rounded-sm ${SCORE_CLASS[t.results[id]]}`}
                      style={{ height: `${t.results[id] * 8}px` }}
                    />
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TestFlow({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<MobilityResults>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = MOBILITY_TEST_IDS[index]!;
  const def = ro.tests.defs[id];
  const isLast = index === MOBILITY_TEST_IDS.length - 1;

  async function next() {
    if (!isLast) return setIndex(index + 1);
    setBusy(true);
    setError('');
    const res = await api('/tests', { method: 'POST', body: { results } });
    setBusy(false);
    if (res.ok) onSaved();
    else setError(ro.common.genericError);
  }

  return (
    <div className="flex flex-1 flex-col gap-5 px-4 pt-2">
      <TopBar title={ro.tests.progress(index + 1, MOBILITY_TEST_IDS.length)} onBack={() => (index === 0 ? onCancel() : setIndex(index - 1))} />
      <div className="flex gap-1">
        {MOBILITY_TEST_IDS.map((t, i) => (
          <span key={t} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-brand-light' : 'bg-surface-2'}`} />
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-semibold">{def.name}</h2>
        <p className="text-text/90">{def.how}</p>
        <p className="text-xs text-muted">{ro.tests.zones(zoneLabels(MOBILITY_TEST_ZONES[id]).join(' • '))}</p>
      </div>
      <div className="flex flex-col gap-3">
        {([1, 2, 3] as const).map((score) => (
          <OptionRow
            key={score}
            selected={results[id] === score}
            onClick={() => setResults({ ...results, [id]: score })}
            title={ro.tests.scoreLabels[score]}
            description={def.levels[score]}
            icon={<span className={`size-3 rounded-full ${SCORE_CLASS[score]}`} />}
          />
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-2 pb-4">
        <ErrorText>{error}</ErrorText>
        <Button onClick={next} disabled={!results[id] || busy}>
          {isLast ? ro.tests.save : ro.tests.next}
        </Button>
      </div>
    </div>
  );
}
