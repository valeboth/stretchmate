import { useCallback, useEffect, useRef, useState } from 'react';
import { BodyMap } from '../components/BodyMap';
import { Button, ErrorText, Screen } from '../components/ui';
import { ro } from '../i18n/ro';
import { api } from '../lib/api';
import { exercise, formatMinutes, itemCost, type Session } from '../lib/session';

type Props = {
  session: Session;
  completedPositions: number[];
  onHome: () => void;
};

type Status = { name: 'saving' } | { name: 'failed' } | { name: 'saved'; streak: number };

export function FinalScreen({ session, completedPositions, onHome }: Props) {
  const [status, setStatus] = useState<Status>({ name: 'saving' });
  const done = session.items.filter((i) => completedPositions.includes(i.position));
  const workedSec = done.reduce((acc, i) => acc + itemCost(i), 0);
  const workedZones = [...new Set(done.flatMap((i) => exercise(i.exerciseId).zones.primary))];

  const save = useCallback(async () => {
    setStatus({ name: 'saving' });
    const res = await api<{ streak: { current: number } }>(`/sessions/${session.id}/complete`, {
      method: 'POST',
      body: { completedPositions },
    });
    setStatus(res.ok && res.data ? { name: 'saved', streak: res.data.streak.current } : { name: 'failed' });
  }, [session.id, completedPositions]);

  const attempted = useRef(false);
  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;
    void save();
  }, [save]);

  return (
    <Screen>
      <h1 className="text-center text-2xl font-semibold">{ro.final.title}</h1>
      <p className="text-center text-muted">{ro.final.summary(done.length, formatMinutes(workedSec))}</p>
      <BodyMap mode="mini" highlighted={workedZones} />
      {status.name === 'saving' && <p className="text-center text-sm text-muted">{ro.final.saving}</p>}
      {status.name === 'saved' && status.streak > 0 && (
        <p className="text-center text-xl font-semibold">{ro.final.streak(status.streak)}</p>
      )}
      {status.name === 'failed' ? (
        <>
          <ErrorText>{ro.final.saveFailed}</ErrorText>
          <Button onClick={save}>{ro.final.retry}</Button>
        </>
      ) : (
        <Button onClick={onHome} disabled={status.name === 'saving'}>
          {ro.final.home}
        </Button>
      )}
    </Screen>
  );
}
