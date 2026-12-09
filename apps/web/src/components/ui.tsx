import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-10">{children}</main>
  );
}

export function Page({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <div className="flex flex-1 flex-col gap-5 px-4 pb-6 pt-4">{children}</div>
      {footer && (
        <div className="sticky bottom-0 bg-gradient-to-t from-bg via-bg to-bg/0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
          {footer}
        </div>
      )}
    </main>
  );
}

export function TopBar({ title, onBack, right }: { title?: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="grid min-h-12 grid-cols-[3rem_1fr_3rem] items-center">
      {onBack ? (
        <button onClick={onBack} aria-label="Înapoi" className="flex size-11 items-center justify-center rounded-full text-2xl hover:bg-surface">
          <span aria-hidden>‹</span>
        </button>
      ) : (
        <span />
      )}
      <h1 className="text-center text-base font-semibold tracking-wide">{title}</h1>
      <div className="flex justify-end">{right}</div>
    </header>
  );
}

export function Logo({ className = 'mx-auto h-auto w-56' }: { className?: string }) {
  return <img src="/stretchmate-logo-dark.svg" alt="StretchMate" width={649} height={120} className={className} />;
}

export function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      {label}
      <input
        {...input}
        className="min-h-12 rounded-xl border border-line bg-surface px-4 text-base text-text outline-none placeholder:text-muted focus:border-brand-light focus:ring-2 focus:ring-brand-light/30"
      />
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: { variant?: 'primary' | 'ghost' | 'secondary' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles = {
    primary: 'bg-brand text-white hover:bg-brand/90 disabled:bg-surface-2 disabled:text-muted',
    secondary: 'bg-surface-2 text-text hover:bg-line disabled:opacity-50',
    ghost: 'text-brand-light underline-offset-4 hover:underline disabled:opacity-50',
  }[variant];
  return <button {...props} className={`min-h-12 rounded-2xl px-5 font-semibold transition ${styles} ${className}`} />;
}

export function OptionRow({
  selected,
  title,
  description,
  icon,
  ...props
}: {
  selected: boolean;
  title: string;
  description?: string;
  icon?: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      {...props}
      className={`flex min-h-16 w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left transition ${
        selected ? 'border-brand-light bg-brand/25' : 'border-transparent bg-surface hover:bg-surface-2'
      }`}
    >
      {icon && (
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${selected ? 'text-brand-light' : 'text-muted'}`}>
          {icon}
        </span>
      )}
      <span className="flex flex-col">
        <span className="font-semibold">{title}</span>
        {description && <span className="text-sm text-muted">{description}</span>}
      </span>
    </button>
  );
}

export function Tile({
  selected,
  label,
  icon,
  ...props
}: { selected: boolean; label: string; icon: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-pressed={selected} {...props} className="flex flex-col items-center gap-2 text-center">
      <span
        className={`flex aspect-square w-full items-center justify-center rounded-3xl border transition ${
          selected ? 'border-brand-light bg-brand/25 text-brand-light' : 'border-line bg-surface text-text hover:bg-surface-2'
        }`}
      >
        {icon}
      </span>
      <span className={`text-xs leading-tight ${selected ? 'text-brand-light' : 'text-text'}`}>{label}</span>
    </button>
  );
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
      className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition ${
        selected ? 'border-brand-light bg-brand/25 text-brand-light' : 'border-line bg-surface text-text'
      }`}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-surface p-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-xl px-2 text-sm font-semibold transition ${value === o.value ? 'bg-surface-2 text-text' : 'text-muted'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="presentation">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className="flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-surface p-6 shadow-xl"
      >
        <h2 id="dialog-title" className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-muted">{body}</p>
        <div className="flex flex-col gap-2">
          <button onClick={onConfirm} className="min-h-12 rounded-2xl bg-danger px-4 font-semibold text-bg">
            {confirmLabel}
          </button>
          <Button variant="secondary" onClick={onCancel} autoFocus>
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
    <p role="alert" className="text-sm text-danger">
      {children}
    </p>
  );
}

export function ZoneTags({ names }: { names: string[] }) {
  return <span className="text-sm text-muted">{names.join(' • ')}</span>;
}
