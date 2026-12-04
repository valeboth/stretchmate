import { useState } from 'react';
import { Button, ErrorText, Logo, Screen } from '../components/ui';
import { ro } from '../i18n/ro';
import { api, type Credentials } from '../lib/api';
import { errorMessage } from './AuthScreen';

type Props = {
  credentials: Credentials;
  onLoggedIn: () => void;
  onBack: () => void;
};

export function PendingScreen({ credentials, onLoggedIn, onBack }: Props) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function retry() {
    setBusy(true);
    setStatus('');
    setError('');
    const res = await api('/auth/login', { method: 'POST', body: credentials });
    setBusy(false);
    if (res.ok) return onLoggedIn();
    if (res.error === 'pending') return setStatus(ro.pending.stillPending);
    setError(errorMessage(res.error));
  }

  return (
    <Screen>
      <Logo />
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-xl font-semibold">{ro.pending.title}</h1>
        <p className="opacity-80">{ro.pending.body}</p>
      </div>
      {status && (
        <p role="status" className="text-center text-sm opacity-80">
          {status}
        </p>
      )}
      <ErrorText>{error}</ErrorText>
      <Button onClick={retry} disabled={busy}>
        {ro.pending.retry}
      </Button>
      <Button variant="ghost" onClick={onBack}>
        {ro.pending.back}
      </Button>
    </Screen>
  );
}
