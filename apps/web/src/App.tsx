import { useCallback, useEffect, useState } from 'react';
import { Screen } from './components/ui';
import { ro } from './i18n/ro';
import { api, type Credentials, type Me } from './lib/api';
import { AuthScreen } from './screens/AuthScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PendingScreen } from './screens/PendingScreen';
import { ResetScreen } from './screens/ResetScreen';

type View =
  | { name: 'loading' }
  | { name: 'auth' }
  | { name: 'pending'; credentials: Credentials }
  | { name: 'reset'; token: string }
  | { name: 'home'; me: Me };

function initialView(): View {
  const token = new URLSearchParams(window.location.search).get('token');
  return window.location.pathname === '/reset' && token ? { name: 'reset', token } : { name: 'loading' };
}

export function App() {
  const [view, setView] = useState<View>(initialView);

  const loadMe = useCallback(async () => {
    const res = await api<Me>('/me');
    setView(res.ok && res.data ? { name: 'home', me: res.data } : { name: 'auth' });
  }, []);

  useEffect(() => {
    if (view.name === 'loading') void loadMe();
  }, [view.name, loadMe]);

  switch (view.name) {
    case 'loading':
      return (
        <Screen>
          <p className="text-center opacity-70">{ro.common.loading}</p>
        </Screen>
      );
    case 'auth':
      return (
        <AuthScreen
          onLoggedIn={() => setView({ name: 'loading' })}
          onPending={(credentials) => setView({ name: 'pending', credentials })}
        />
      );
    case 'pending':
      return (
        <PendingScreen
          credentials={view.credentials}
          onLoggedIn={() => setView({ name: 'loading' })}
          onBack={() => setView({ name: 'auth' })}
        />
      );
    case 'reset':
      return (
        <ResetScreen
          token={view.token}
          onDone={() => {
            window.history.replaceState(null, '', '/');
            setView({ name: 'auth' });
          }}
        />
      );
    case 'home':
      return (
        <HomeScreen
          me={view.me}
          onLogout={async () => {
            await api('/auth/logout', { method: 'POST' });
            setView({ name: 'auth' });
          }}
        />
      );
  }
}
