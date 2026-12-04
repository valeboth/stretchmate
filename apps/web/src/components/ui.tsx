import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-10">{children}</main>
  );
}

export function Logo() {
  return (
    <picture>
      <source srcSet="/stretchmate-logo-dark.svg" media="(prefers-color-scheme: dark)" />
      <img src="/stretchmate-logo-light.svg" alt="StretchMate" width={649} height={120} className="mx-auto h-auto w-56" />
    </picture>
  );
}

export function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <input
        {...input}
        className="min-h-11 rounded-lg border border-ink/20 bg-white px-3 text-base text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30 dark:border-paper/20 dark:bg-ink/60 dark:text-paper"
      />
      {hint && <span className="text-xs font-normal opacity-70">{hint}</span>}
    </label>
  );
}

export function Button({ variant = 'primary', ...props }: { variant?: 'primary' | 'ghost' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles =
    variant === 'primary'
      ? 'bg-brand text-white hover:bg-brand/90 disabled:opacity-50'
      : 'text-brand underline-offset-4 hover:underline dark:text-brand-light';
  return <button {...props} className={`min-h-11 rounded-lg px-4 font-semibold ${styles}`} />;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-red-700 dark:text-red-300">
      {children}
    </p>
  );
}
