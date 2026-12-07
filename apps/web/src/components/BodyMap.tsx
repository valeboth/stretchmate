import type { ZoneId } from '@stretchmate/content';
import { useState, type KeyboardEvent } from 'react';
import { ro } from '../i18n/ro';

type Rect = [x: number, y: number, w: number, h: number, r?: number];
type Side = 'front' | 'back';

function rect([x, y, w, h, r = 8]: Rect): string {
  return `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${w - 2 * r}a${r},${r} 0 0 1 -${r},-${r}v-${h - 2 * r}a${r},${r} 0 0 1 ${r},-${r}z`;
}
const path = (...rects: Rect[]) => rects.map(rect).join('');

// Stylised silhouettes on a 200×400 grid drawn at up to 320 px wide (1.6 px per unit):
// every zone piece is at least 28 units across so each tap target stays above 44 px.
const NEUTRAL: Record<Side, string> = {
  front: path([78, 6, 44, 50, 22], [16, 232, 22, 26, 11], [162, 232, 22, 26, 11], [70, 304, 26, 84, 10], [104, 304, 26, 84, 10]),
  back: path([78, 6, 44, 50, 22], [20, 172, 26, 60, 10], [154, 172, 26, 60, 10], [16, 232, 22, 26, 11], [162, 232, 22, 26, 11]),
};

const ZONE_SHAPES: Record<Side, Partial<Record<ZoneId, string>>> = {
  front: {
    neck: path([84, 54, 32, 28, 6]),
    shoulders: path([34, 80, 32, 36, 14], [134, 80, 32, 36, 14]),
    chest: path([66, 84, 68, 48, 10]),
    arms: path([28, 118, 28, 52, 10], [144, 118, 28, 52, 10]),
    forearms: path([20, 172, 28, 58, 10], [152, 172, 28, 58, 10]),
    core: path([70, 134, 60, 52, 8]),
    hips: path([66, 188, 68, 30, 10]),
    quads: path([68, 220, 30, 82, 10], [102, 220, 30, 82, 10]),
  },
  back: {
    neck: path([84, 54, 32, 28, 6]),
    shoulders: path([34, 80, 32, 36, 14], [134, 80, 32, 36, 14]),
    upper_back: path([66, 84, 68, 36, 10], [90, 118, 20, 30, 4]),
    lats: path([62, 122, 28, 46, 8], [110, 122, 28, 46, 8]),
    arms: path([28, 118, 28, 52, 10], [144, 118, 28, 52, 10]),
    lower_back: path([90, 150, 20, 18, 4], [70, 168, 60, 28, 8]),
    glutes: path([66, 198, 68, 34, 12]),
    hamstrings: path([68, 234, 30, 68, 10], [102, 234, 30, 68, 10]),
    calves: path([68, 304, 28, 76, 10], [104, 304, 28, 76, 10]),
  },
};

type Props = {
  mode: 'select';
  selected: readonly ZoneId[];
  onToggle: (zone: ZoneId) => void;
};

export function BodyMap({ selected, onToggle }: Props) {
  const [side, setSide] = useState<Side>('front');

  const onKey = (zone: ZoneId) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onToggle(zone);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="grid w-full grid-cols-2 rounded-lg bg-ink/5 p-1 dark:bg-paper/10" role="tablist">
        {(['front', 'back'] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={side === s}
            onClick={() => setSide(s)}
            className={`min-h-11 rounded-md text-sm font-semibold ${side === s ? 'bg-white text-ink shadow-sm dark:bg-ink dark:text-paper' : 'opacity-70'}`}
          >
            {s === 'front' ? ro.bodyMap.front : ro.bodyMap.back}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 200 400" className="h-auto w-full max-w-xs touch-manipulation select-none" role="group" aria-label={side === 'front' ? ro.bodyMap.front : ro.bodyMap.back}>
        <path d={NEUTRAL[side]} className="fill-ink/10 dark:fill-paper/15" />
        {(Object.entries(ZONE_SHAPES[side]) as [ZoneId, string][]).map(([zone, d]) => {
          const isSelected = selected.includes(zone);
          return (
            <path
              key={zone}
              d={d}
              data-zone={zone}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={ro.zones[zone]}
              onClick={() => onToggle(zone)}
              onKeyDown={onKey(zone)}
              className={`cursor-pointer stroke-paper stroke-2 outline-none transition-colors focus-visible:stroke-brand dark:stroke-ink ${
                isSelected ? 'fill-brand dark:fill-brand-light' : 'fill-ink/25 hover:fill-ink/35 dark:fill-paper/30'
              }`}
            />
          );
        })}
      </svg>
    </div>
  );
}
