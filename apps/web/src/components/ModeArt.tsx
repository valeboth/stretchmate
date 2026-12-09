import type { Mode } from '@stretchmate/content';

export type ArtKind = Mode | 'library';

const PALETTE: Record<ArtKind, [string, string, string]> = {
  daily: ['#d9c7aa', '#7d6a55', '#2a241f'],
  before: ['#3cc4a4', '#0e7c66', '#0b231e'],
  after: ['#7d93b8', '#34445e', '#121822'],
  desk: ['#e0b26b', '#8a5a2b', '#24180e'],
  library: ['#b9a6e0', '#5b4a8a', '#1a1526'],
};

// Same pose as the logo mark, enlarged and repeated as a soft motion trail.
export function ModeArt({ mode, className = '' }: { mode: ArtKind; className?: string }) {
  const [light, mid, dark] = PALETTE[mode];
  const id = `art-${mode}`;
  return (
    <svg viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.45" stopColor={dark} stopOpacity="0" />
          <stop offset="1" stopColor={dark} stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect width="300" height="420" fill={`url(#${id}-bg)`} />
      <g transform="translate(150 175) scale(1.35) translate(-102.5 -97.7)" fill="none" strokeLinecap="round">
        <path d="M65 148 Q62 40 140 48" stroke="#f4f1ea" strokeOpacity="0.12" strokeWidth="38" />
        <path d="M65 148 Q62 40 140 48" stroke="#f4f1ea" strokeOpacity="0.22" strokeWidth="24" />
        <path d="M65 148 Q62 40 140 48" stroke="#f4f1ea" strokeWidth="14" />
        <circle cx="106" cy="88" r="12" fill="#f4f1ea" />
      </g>
      <rect width="300" height="420" fill={`url(#${id}-fade)`} />
    </svg>
  );
}
