import type { Mode } from '@stretchmate/content';
import { useEffect, useMemo, useState } from 'react';
import { ErrorText } from '../components/ui';
import { ro } from '../i18n/ro';
import { api } from '../lib/api';
import { formatMinutes, localDateAndTz } from '../lib/session';

type HistorySession = {
  id: string;
  mode: Mode;
  minutes: number;
  localDate: string;
  exercises: number;
  workedSec: number;
};
type History = { month: string; streak: { current: number; max: number }; sessions: HistorySession[] };

const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
};

export function HistoryScreen() {
  const { localDate } = localDateAndTz();
  const today = localDate;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [data, setData] = useState<History | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setError(false);
    void api<History>(`/history?month=${month}&localDate=${today}`).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data) setData(res.data);
      else setError(true);
    });
    return () => {
      cancelled = true;
    };
  }, [month, today]);

  const days = useMemo(() => {
    const [y, m] = month.split('-').map(Number) as [number, number];
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const withSession = new Set(data?.month === month ? data.sessions.map((s) => s.localDate) : []);
    return {
      blanks: firstWeekday,
      list: Array.from({ length: count }, (_, i) => {
        const date = `${month}-${String(i + 1).padStart(2, '0')}`;
        return { day: i + 1, date, active: withSession.has(date), isToday: date === today };
      }),
    };
  }, [month, data, today]);

  const [y, m] = month.split('-').map(Number) as [number, number];
  const sessions = data?.month === month ? data.sessions : [];

  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pt-6">
      <h1 className="text-3xl font-semibold">{ro.history.title}</h1>

      {data && (
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1 rounded-3xl bg-surface p-4">
            <span className="text-2xl font-semibold">🔥 {data.streak.current}</span>
            <span className="text-sm text-muted">{ro.history.currentStreak(data.streak.current)}</span>
          </div>
          <div className="flex flex-col justify-end rounded-3xl bg-surface p-4">
            <span className="text-sm text-muted">{ro.history.maxStreak(data.streak.max)}</span>
          </div>
        </div>
      )}

      <section className="flex flex-col gap-4 rounded-3xl bg-surface p-4">
        <div className="flex items-center justify-between">
          <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label={ro.history.previous} className="flex size-11 items-center justify-center rounded-full text-2xl hover:bg-surface-2">
            ‹
          </button>
          <span className="font-semibold">
            {ro.history.months[m - 1]} {y}
          </span>
          <button
            onClick={() => setMonth(shiftMonth(month, 1))}
            disabled={month >= today.slice(0, 7)}
            aria-label={ro.history.next}
            className="flex size-11 items-center justify-center rounded-full text-2xl hover:bg-surface-2 disabled:opacity-30"
          >
            ›
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-2 text-center text-sm">
          {ro.history.weekdays.map((d) => (
            <span key={d} className="text-xs text-muted">
              {d}
            </span>
          ))}
          {Array.from({ length: days.blanks }, (_, i) => (
            <span key={`b${i}`} />
          ))}
          {days.list.map((d) => (
            <span key={d.date} className="flex flex-col items-center gap-1" data-date={d.date} data-active={d.active || undefined}>
              <span className={`flex size-8 items-center justify-center rounded-full ${d.isToday ? 'border border-muted' : ''}`}>
                {d.day}
              </span>
              <span className={`size-1.5 rounded-full ${d.active ? 'bg-brand-light' : 'bg-transparent'}`} />
            </span>
          ))}
        </div>
      </section>

      {error && <ErrorText>{ro.common.genericError}</ErrorText>}

      <ul className="flex flex-col gap-2 pb-4">
        {data?.month === month && sessions.length === 0 && <li className="text-sm text-muted">{ro.history.empty}</li>}
        {sessions.map((s) => (
          <li key={s.id} className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
            <span className="flex flex-col">
              <span className="font-semibold">{ro.home.modes[s.mode].title}</span>
              <span className="text-sm text-muted">{ro.history.sessionLine(s.exercises, formatMinutes(s.workedSec))}</span>
            </span>
            <span className="text-sm text-muted">
              {Number(s.localDate.slice(8))} {ro.history.months[Number(s.localDate.slice(5, 7)) - 1]!.slice(0, 3).toLowerCase()}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
