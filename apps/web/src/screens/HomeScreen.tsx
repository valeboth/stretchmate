import { Button, Logo, Screen } from '../components/ui';
import { ro } from '../i18n/ro';
import type { Me } from '../lib/api';

export function HomeScreen({ me, onLogout }: { me: Me; onLogout: () => void }) {
  return (
    <Screen>
      <Logo />
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-xl font-semibold">{ro.home.greeting(me.displayName)}</h1>
        <p className="opacity-80">{ro.home.comingSoon}</p>
      </div>
      <Button variant="ghost" onClick={onLogout}>
        {ro.home.logout}
      </Button>
    </Screen>
  );
}
