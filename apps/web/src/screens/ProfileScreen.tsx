import { Button } from '../components/ui';
import { ro } from '../i18n/ro';
import type { Me } from '../lib/api';

export function ProfileScreen({ me, onLogout }: { me: Me; onLogout: () => void }) {
  return (
    <div className="flex flex-1 flex-col gap-6 px-5 pt-6">
      <h1 className="text-3xl font-semibold">{ro.profile.title}</h1>
      <div className="flex flex-col gap-1 rounded-3xl bg-surface p-5">
        <span className="text-lg font-semibold">{me.displayName}</span>
        <span className="text-sm text-muted">{me.email}</span>
      </div>
      <Button variant="secondary" onClick={onLogout}>
        {ro.home.logout}
      </Button>
    </div>
  );
}
