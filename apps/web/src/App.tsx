import type { Mode, SensitiveArea } from '@stretchmate/content';
import { useCallback, useEffect, useState } from 'react';
import { TabLayout, type Tab } from './components/TabBar';
import { Screen } from './components/ui';
import { ro } from './i18n/ro';
import { api, type Credentials, type Me } from './lib/api';
import { preloadGong } from './lib/gong';
import { localDateAndTz, type NewSession, type Session, type SessionItem } from './lib/session';
import { AuthScreen } from './screens/AuthScreen';
import { DisclaimerScreen } from './screens/DisclaimerScreen';
import { FinalScreen } from './screens/FinalScreen';
import { BodyMapScreen } from './screens/BodyMapScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TestsScreen } from './screens/TestsScreen';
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
  | { name: 'library' }
  | { name: 'disclaimer' }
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
  const [startTest, setStartTest] = useState(false);

  const loadMe = useCallback(async () => {
    const res = await api<Me>(`/me?localDate=${localDateAndTz().localDate}`);
    if (res.ok && res.data) {
      setMe(res.data);
      setView(res.data.settings.disclaimerAcceptedAt ? { name: 'home' } : { name: 'disclaimer' });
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

  const answerAvoid = async (area: SensitiveArea, stillAvoiding: boolean) => {
    if (!me) return;
    const { localDate } = localDateAndTz();
    const avoidAreas = (me.settings.avoidAreas as SensitiveArea[]).filter((a) => stillAvoiding || a !== area);
    const body = stillAvoiding ? { confirmAvoid: [area], localDate } : { avoidAreas, localDate };
    const res = await api('/settings', { method: 'PUT', body });
    if (res.ok) setMe({ ...me, avoidToConfirm: null, settings: { ...me.settings, avoidAreas } });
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

  const swap = async (position: number, easier = false): Promise<boolean> => {
    if (!session) return false;
    const res = await api<{ item: SessionItem }>(`/sessions/${session.id}/swap`, {
      method: 'POST',
      body: easier ? { position, easier } : { position },
    });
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
    case 'disclaimer':
      return me ? (
        <DisclaimerScreen
          onAccepted={(disclaimerAcceptedAt) => {
            setMe({ ...me, settings: { ...me.settings, disclaimerAcceptedAt } });
            setView({ name: 'home' });
          }}
        />
      ) : null;
    case 'home':
      return me ? (
        <TabLayout
          tab={tab}
          onTab={(t) => {
            setStartTest(false);
            setTab(t);
          }}
        >
          {tab === 'home' && (
            <HomeScreen
              me={me}
              onStart={(mode) => setView({ name: 'setup', mode })}
              onTakeTest={() => {
                setStartTest(true);
                setTab('tests');
              }}
              onAvoidAnswer={answerAvoid}
              onOpenLibrary={() => setView({ name: 'library' })}
            />
          )}
          {tab === 'history' && <HistoryScreen />}
          {tab === 'bodyMap' && <BodyMapScreen />}
          {tab === 'tests' && <TestsScreen startImmediately={startTest} onSaved={() => setMe({ ...me, testDue: false })} />}
          {tab === 'settings' && (
            <SettingsScreen
              me={me}
              onChange={(avoidAreas) => setMe({ ...me, settings: { ...me.settings, avoidAreas } })}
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
    case 'library':
      return <LibraryScreen brokenVideos={me?.brokenVideos ?? []} onBack={() => setView({ name: 'home' })} />;
    case 'setup':
      return (
        <SetupScreen
          mode={view.mode}
          avoidAreas={(me?.settings.avoidAreas ?? []) as SensitiveArea[]}
          onGenerate={generate}
          onBack={goHome}
          onOpenSettings={() => {
            setTab('settings');
            setView({ name: 'home' });
          }}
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
