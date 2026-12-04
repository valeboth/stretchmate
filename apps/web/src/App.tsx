import { ro } from './i18n/ro';

export function App() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4">
      <picture>
        <source srcSet="/stretchmate-logo-dark.svg" media="(prefers-color-scheme: dark)" />
        <img
          src="/stretchmate-logo-light.svg"
          alt={ro.appName}
          width={649}
          height={120}
          className="h-auto w-full max-w-xs"
        />
      </picture>
      <p className="text-lg opacity-80">{ro.comingSoon}</p>
    </main>
  );
}
