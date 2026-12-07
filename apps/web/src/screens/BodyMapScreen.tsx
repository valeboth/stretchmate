import type { ZoneId } from '@stretchmate/content';
import { useEffect, useState } from 'react';
import { BodyMap, type Coverage } from '../components/BodyMap';
import { ErrorText } from '../components/ui';
import { ro } from '../i18n/ro';
import { api } from '../lib/api';
import { localDateAndTz } from '../lib/session';

const LEGEND: { coverage: Coverage; swatch: string }[] = [
  { coverage: 'fresh', swatch: 'bg-brand-light' },
  { coverage: 'recent', swatch: 'bg-amber-300' },
  { coverage: 'stale', swatch: 'bg-surface-2 border border-muted/60' },
];

export function BodyMapScreen() {
  const [days, setDays] = useState<Partial<Record<ZoneId, number | null>> | null>(null);
  const [error, setError] = useState(false);
  const [inspected, setInspected] = useState<ZoneId | null>(null);

  useEffect(() => {
    const { localDate } = localDateAndTz();
    void api<{ zones: Record<ZoneId, number | null> }>(`/body-map?localDate=${localDate}`).then((res) => {
      if (res.ok && res.data) setDays(res.data.zones);
      else setError(true);
    });
  }, []);

  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pt-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold">{ro.bodyMap.title}</h1>
        <p className="text-sm text-muted">{ro.bodyMap.intro}</p>
      </div>
      {error && <ErrorText>{ro.common.genericError}</ErrorText>}
      {days && (
        <>
          <BodyMap mode="coverage" days={days} onInspect={setInspected} />
          <p className="min-h-12 rounded-2xl bg-surface px-4 py-3 text-sm" aria-live="polite">
            {inspected ? (
              <>
                <span className="font-semibold">{ro.zones[inspected].charAt(0).toUpperCase() + ro.zones[inspected].slice(1)}</span>
                <span className="text-muted"> · {ro.bodyMap.daysAgo(days[inspected] ?? null)}</span>
              </>
            ) : (
              <span className="text-muted">{ro.bodyMap.tapHint}</span>
            )}
          </p>
          <ul className="flex flex-col gap-2 pb-4">
            {LEGEND.map(({ coverage, swatch }) => (
              <li key={coverage} className="flex items-center gap-3 text-sm">
                <span className={`size-4 rounded-full ${swatch}`} />
                {ro.bodyMap.legend[coverage]}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
