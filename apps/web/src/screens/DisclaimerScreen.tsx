import { useState } from 'react';
import { Button, ErrorText, Logo, Screen } from '../components/ui';
import { ro } from '../i18n/ro';
import { api } from '../lib/api';

export function DisclaimerScreen({ onAccepted }: { onAccepted: (acceptedAt: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function accept() {
    setBusy(true);
    setError('');
    const res = await api<{ disclaimerAcceptedAt: string }>('/settings', { method: 'PUT', body: { acceptDisclaimer: true } });
    setBusy(false);
    if (res.ok && res.data) onAccepted(res.data.disclaimerAcceptedAt);
    else setError(ro.common.genericError);
  }

  return (
    <Screen>
      <Logo />
      <section className="flex flex-col gap-4 rounded-3xl bg-surface p-6">
        <h1 className="text-xl font-semibold">{ro.disclaimer.title}</h1>
        {ro.disclaimer.body.map((p) => (
          <p key={p} className="leading-relaxed text-text/90">
            {p}
          </p>
        ))}
      </section>
      <ErrorText>{error}</ErrorText>
      <Button onClick={accept} disabled={busy}>
        {ro.disclaimer.accept}
      </Button>
    </Screen>
  );
}
