import type { ReactNode } from 'react';
import { ro } from '../i18n/ro';
import { HomeIcon, ProfileIcon } from './Icons';

export type Tab = 'home' | 'profile';

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'home', label: ro.profile.tabHome, icon: <HomeIcon /> },
  { id: 'profile', label: ro.profile.title, icon: <ProfileIcon /> },
];

export function TabLayout({ tab, onTab, children }: { tab: Tab; onTab: (tab: Tab) => void; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <main className="flex flex-1 flex-col pb-24">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-line/60 bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => onTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs ${tab === t.id ? 'text-text' : 'text-muted'}`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
