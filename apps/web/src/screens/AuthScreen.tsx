import { useEffect, useState, type FormEvent } from 'react';
import { Turnstile } from '../components/Turnstile';
import { Button, ErrorText, Field, Logo, Screen, Segmented } from '../components/ui';
import { ro } from '../i18n/ro';
import { api, type Credentials } from '../lib/api';

type Props = {
  onLoggedIn: () => void;
  onPending: (credentials: Credentials) => void;
};

export function errorMessage(error: string | null): string {
  switch (error) {
    case 'invalid_credentials':
      return ro.auth.invalidCredentials;
    case 'rate_limited':
      return ro.common.rateLimited;
    case 'invalid_input':
      return ro.auth.invalidInput;
    case 'captcha_failed':
      return ro.auth.captchaFailed;
    case 'email_taken':
      return ro.auth.emailTaken;
    default:
      return ro.common.genericError;
  }
}

export function AuthScreen({ onLoggedIn, onPending }: Props) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [forgotSent, setForgotSent] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== 'signup' || siteKey) return;
    void api<{ turnstileSiteKey: string }>('/auth/config').then((r) => setSiteKey(r.data?.turnstileSiteKey ?? null));
  }, [mode, siteKey]);

  const switchMode = (next: 'login' | 'signup' | 'forgot') => {
    setMode(next);
    setError('');
    setForgotSent(false);
  };

  async function submitForgot(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await api('/auth/forgot', { method: 'POST', body: { email: email.trim() } });
    setBusy(false);
    if (res.ok) setForgotSent(true);
    else setError(errorMessage(res.error));
  }

  if (mode === 'forgot') {
    return (
      <Screen>
        <Logo />
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold">{ro.auth.forgotTitle}</h1>
          <p className="text-sm text-muted">{ro.auth.forgotIntro}</p>
        </div>
        {forgotSent ? (
          <p role="status" className="rounded-2xl bg-brand/25 px-4 py-3 text-sm text-brand-light">
            {ro.auth.forgotSent}
          </p>
        ) : (
          <form onSubmit={submitForgot} className="flex flex-col gap-4">
            <Field label={ro.auth.email} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={busy}>
              {ro.auth.forgotSubmit}
            </Button>
          </form>
        )}
        <Button variant="ghost" onClick={() => switchMode('login')}>
          {ro.auth.forgotBack}
        </Button>
      </Screen>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const credentials = { email: email.trim(), password };

    if (mode === 'signup') {
      if (password.length < 10) return setError(ro.auth.passwordTooShort);
      if (!captcha) return setError(ro.auth.captchaRequired);
    }

    setBusy(true);
    const res =
      mode === 'login'
        ? await api('/auth/login', { method: 'POST', body: credentials })
        : await api('/auth/signup', {
            method: 'POST',
            body: { ...credentials, displayName: displayName.trim(), turnstileToken: captcha },
          });
    setBusy(false);

    if (mode === 'signup') {
      setCaptcha(null);
      setCaptchaKey((k) => k + 1);
      return res.ok ? onPending(credentials) : setError(errorMessage(res.error));
    }
    if (res.ok) return onLoggedIn();
    if (res.error === 'pending') return onPending(credentials);
    setError(errorMessage(res.error));
  }

  return (
    <Screen>
      <h1 className="sr-only">{ro.appName}</h1>
      <Logo />
      <Segmented
        value={mode as 'login' | 'signup'}
        onChange={switchMode}
        options={[
          { value: 'login', label: ro.auth.loginTab },
          { value: 'signup', label: ro.auth.signupTab },
        ]}
      />
      <form onSubmit={submit} className="flex flex-col gap-4">
        {mode === 'signup' && (
          <Field
            label={ro.auth.displayName}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            autoComplete="nickname"
            maxLength={50}
            required
          />
        )}
        <Field
          label={ro.auth.email}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
        <Field
          label={ro.auth.password}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          hint={mode === 'signup' ? ro.auth.passwordHint : undefined}
          required
        />
        {mode === 'signup' && siteKey && <Turnstile key={captchaKey} siteKey={siteKey} onToken={setCaptcha} />}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy}>
          {mode === 'login' ? ro.auth.loginButton : ro.auth.signupButton}
        </Button>
      </form>
      {mode === 'login' && (
        <Button variant="ghost" onClick={() => switchMode('forgot')}>
          {ro.auth.forgotLink}
        </Button>
      )}
      {mode === 'signup' && error === ro.auth.emailTaken && (
        <Button variant="secondary" onClick={() => switchMode('login')}>
          {ro.auth.goToLogin}
        </Button>
      )}
    </Screen>
  );
}
