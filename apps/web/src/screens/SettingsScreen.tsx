import { SENSITIVE_AREAS, type SensitiveArea } from '@stretchmate/content';
import { useState } from 'react';
import { Button, ErrorText } from '../components/ui';
import { ro } from '../i18n/ro';
import { api, type Me } from '../lib/api';
import { localDateAndTz } from '../lib/session';

type Props = {
  me: Me;
  onChange: (avoidAreas: SensitiveArea[]) => void;
  onLogout: () => void;
};

export function SettingsScreen({ me, onChange, onLogout }: Props) {
  const [avoid, setAvoid] = useState<SensitiveArea[]>(me.settings.avoidAreas as SensitiveArea[]);
  const [error, setError] = useState('');

  async function toggle(area: SensitiveArea) {
    const previous = avoid;
    const next = avoid.includes(area) ? avoid.filter((a) => a !== area) : [...avoid, area];
    setAvoid(next);
    setError('');
    const res = await api('/settings', { method: 'PUT', body: { avoidAreas: next, localDate: localDateAndTz().localDate } });
    if (res.ok) onChange(next);
    else {
      setAvoid(previous);
      setError(ro.settings.saveFailed);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-6 px-5 pt-6">
      <h1 className="text-3xl font-semibold">{ro.settings.title}</h1>

      <div className="flex flex-col gap-1 rounded-3xl bg-surface p-5">
        <span className="text-lg font-semibold">{me.displayName}</span>
        <span className="text-sm text-muted">{me.email}</span>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{ro.settings.avoidTitle}</h2>
          <p className="text-sm text-muted">{ro.settings.avoidIntro}</p>
        </div>
        <ul className="flex flex-col overflow-hidden rounded-2xl bg-surface">
          {SENSITIVE_AREAS.map((area) => {
            const on = avoid.includes(area);
            const label = ro.sensitiveAreas[area].charAt(0).toUpperCase() + ro.sensitiveAreas[area].slice(1);
            return (
              <li key={area} className="border-b border-line/60 last:border-0">
                <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4">
                  <span>{label}</span>
                  <input type="checkbox" role="switch" checked={on} onChange={() => void toggle(area)} className="peer sr-only" />
                  <span
                    aria-hidden
                    className={`relative h-7 w-12 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand-light ${on ? 'bg-brand' : 'bg-surface-2'}`}
                  >
                    <span className={`absolute top-1 size-5 rounded-full bg-text transition-all ${on ? 'left-6' : 'left-1'}`} />
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <ErrorText>{error}</ErrorText>
      </section>

      <section className="flex flex-col gap-2 rounded-2xl bg-surface p-5">
        <h2 className="font-semibold">{ro.disclaimer.settingsTitle}</h2>
        {ro.disclaimer.body.map((p) => (
          <p key={p} className="text-sm leading-relaxed text-muted">
            {p}
          </p>
        ))}
      </section>

      <Button variant="secondary" onClick={onLogout} className="mb-4">
        {ro.home.logout}
      </Button>
    </div>
  );
}
