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

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: { variant?: 'primary' | 'ghost' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles =
    variant === 'primary'
      ? 'bg-brand text-white hover:bg-brand/90 disabled:opacity-50'
      : 'text-brand underline-offset-4 hover:underline disabled:opacity-50 dark:text-brand-light';
  return <button {...props} className={`min-h-11 rounded-lg px-4 font-semibold ${styles} ${className}`} />;
}

export function Chip({
  selected,
  children,
  ...props
}: { selected: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      {...props}
      className={`min-h-11 rounded-full border px-4 text-sm font-medium ${
        selected
          ? 'border-brand bg-brand text-white'
          : 'border-ink/20 bg-white text-ink dark:border-paper/20 dark:bg-ink/60 dark:text-paper'
      }`}
    >
      {children}
    </button>
  );
}

export function Dialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" role="presentation">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className="flex w-full max-w-sm flex-col gap-4 rounded-2xl bg-paper p-6 text-ink shadow-xl dark:bg-ink dark:text-paper"
      >
        <h2 id="dialog-title" className="text-lg font-semibold">
          {title}
        </h2>
        <p className="opacity-80">{body}</p>
        <div className="flex flex-col gap-2">
          <button onClick={onConfirm} className="min-h-11 rounded-lg bg-red-700 px-4 font-semibold text-white">
            {confirmLabel}
          </button>
          <Button variant="ghost" onClick={onCancel} autoFocus>
            {cancelLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm text-red-700 dark:text-red-300">
      {children}
    </p>
  );
}
