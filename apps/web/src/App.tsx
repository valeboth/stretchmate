import type { Mode, SensitiveArea } from '@stretchmate/content';
import { useCallback, useEffect, useState } from 'react';
import { TabLayout, type Tab } from './components/TabBar';
import { Screen } from './components/ui';
import { ro } from './i18n/ro';
import { api, type Credentials, type Me } from './lib/api';
import { preloadGong } from './lib/gong';
import { localDateAndTz, type NewSession, type Session, type SessionItem } from './lib/session';
import { AuthScreen } from './screens/AuthScreen';
import { FinalScreen } from './screens/FinalScreen';
import { BodyMapScreen } from './screens/BodyMapScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { PendingScreen } from './screens/PendingScreen';
import { PresentationScreen } from './screens/PresentationScreen';
import { ResetScreen } from './screens/ResetScreen';
import { SessionScreen } from './screens/SessionScreen';
import { SetupScreen } from './screens/SetupScreen';

type View =
  | { name: 'loading' }
  | { name: 'auth' }
  | { name: 'pending'; credentials: Credentials }
  | { name: 'reset'; token: string }
  | { name: 'home' }
  | { name: 'setup'; mode: Mode }
  | { name: 'presentation' }
  | { name: 'session' }
  | { name: 'final'; completedPositions: number[] };

function initialView(): View {
  const token = new URLSearchParams(window.location.search).get('token');
  return window.location.pathname === '/reset' && token ? { name: 'reset', token } : { name: 'loading' };
}

export function App() {
  const [view, setView] = useState<View>(initialView);
  const [me, setMe] = useState<Me | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [tab, setTab] = useState<Tab>('home');

  const loadMe = useCallback(async () => {
    const res = await api<Me>(`/me?localDate=${localDateAndTz().localDate}`);
    if (res.ok && res.data) {
      setMe(res.data);
      setView({ name: 'home' });
    } else {
      setView({ name: 'auth' });
    }
  }, []);

  useEffect(() => {
    if (view.name === 'loading') void loadMe();
  }, [view.name, loadMe]);

  const goHome = () => {
    setSession(null);
    setTab('home');
    setView({ name: 'loading' });
  };

  const abandon = () => {
    if (session) void api(`/sessions/${session.id}/abandon`, { method: 'POST' });
    goHome();
  };

  const generate = async (request: NewSession): Promise<string | null> => {
    const res = await api<Session>('/sessions', { method: 'POST', body: { ...request, ...localDateAndTz() } });
    if (res.ok && res.data) {
      preloadGong();
      setSession(res.data);
      setView({ name: 'presentation' });
      return null;
    }
    if (res.status === 401) {
      setView({ name: 'auth' });
      return null;
    }
    return res.error === 'no_exercises' ? ro.setup.noExercises : ro.common.genericError;
  };

  const swap = async (position: number): Promise<boolean> => {
    if (!session) return false;
    const res = await api<{ item: SessionItem }>(`/sessions/${session.id}/swap`, { method: 'POST', body: { position } });
    if (!res.ok || !res.data) return false;
    const next = res.data.item;
    setSession((s) => s && { ...s, items: s.items.map((i) => (i.position === position ? next : i)) });
    return true;
  };

  switch (view.name) {
    case 'loading':
      return (
        <Screen>
          <p className="text-center text-muted">{ro.common.loading}</p>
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
      return me ? (
        <TabLayout tab={tab} onTab={setTab}>
          {tab === 'home' && <HomeScreen me={me} onStart={(mode) => setView({ name: 'setup', mode })} />}
          {tab === 'history' && <HistoryScreen />}
          {tab === 'bodyMap' && <BodyMapScreen />}
          {tab === 'profile' && (
            <ProfileScreen
              me={me}
              onLogout={async () => {
                await api('/auth/logout', { method: 'POST' });
                setMe(null);
                setTab('home');
                setView({ name: 'auth' });
              }}
            />
          )}
        </TabLayout>
      ) : null;
    case 'setup':
      return (
        <SetupScreen
          mode={view.mode}
          avoidAreas={(me?.settings.avoidAreas ?? []) as SensitiveArea[]}
          onGenerate={generate}
          onBack={goHome}
        />
      );
    case 'presentation':
      return session ? (
        <PresentationScreen
          session={session}
          onSwap={swap}
          onStart={() => setView({ name: 'session' })}
          onBack={abandon}
        />
      ) : null;
    case 'session':
      return session ? (
        <SessionScreen
          session={session}
          brokenVideos={me?.brokenVideos ?? []}
          onSwap={swap}
          onFinished={(completedPositions) => setView({ name: 'final', completedPositions })}
          onAbandon={abandon}
        />
      ) : null;
    case 'final':
      return session ? (
        <FinalScreen session={session} completedPositions={view.completedPositions} onHome={goHome} />
      ) : null;
  }
}
