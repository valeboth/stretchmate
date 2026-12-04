import { useState, type FormEvent } from 'react';
import { Button, ErrorText, Field, Logo, Screen } from '../components/ui';
import { ro } from '../i18n/ro';
import { api } from '../lib/api';
import { errorMessage } from './AuthScreen';

export function ResetScreen({ token, onDone }: { token: string; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 10) return setError(ro.auth.passwordTooShort);
    if (password !== repeat) return setError(ro.reset.mismatch);
    setBusy(true);
    const res = await api('/auth/reset', { method: 'POST', body: { token, password } });
    setBusy(false);
    if (res.ok) return setDone(true);
    setError(res.error === 'invalid_token' ? ro.reset.invalidToken : errorMessage(res.error));
  }

  if (done) {
    return (
      <Screen>
        <Logo />
        <p className="text-center">{ro.reset.done}</p>
        <Button onClick={onDone}>{ro.reset.toLogin}</Button>
      </Screen>
    );
  }

  return (
    <Screen>
      <Logo />
      <h1 className="text-center text-xl font-semibold">{ro.reset.title}</h1>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label={ro.reset.newPassword}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          hint={ro.auth.passwordHint}
          required
        />
        <Field
          label={ro.reset.repeatPassword}
          type="password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
          autoComplete="new-password"
          required
        />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy}>
          {ro.reset.save}
        </Button>
      </form>
    </Screen>
  );
}
