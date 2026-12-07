import type { ZoneId } from '@stretchmate/content';
import { useState, type KeyboardEvent } from 'react';
import { ro } from '../i18n/ro';
import { Segmented } from './ui';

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

export type Coverage = 'fresh' | 'recent' | 'stale';

export function coverageOf(days: number | null | undefined): Coverage {
  if (days === null || days === undefined || days >= 7) return 'stale';
  return days <= 2 ? 'fresh' : 'recent';
}

const COVERAGE_CLASS: Record<Coverage, string> = {
  fresh: 'fill-brand-light/80 stroke-brand-light',
  recent: 'fill-amber-300/70 stroke-amber-300',
  stale: 'fill-surface-2 stroke-muted/60',
};

type Props =
  | { mode: 'select'; selected: readonly ZoneId[]; onToggle: (zone: ZoneId) => void }
  | { mode: 'coverage'; days: Partial<Record<ZoneId, number | null>>; onInspect?: (zone: ZoneId) => void }
  | { mode: 'mini'; highlighted: readonly ZoneId[] };

function Figure({ side, zoneClass, zoneProps, className, label }: {
  side: Side;
  zoneClass: (zone: ZoneId) => string;
  zoneProps?: (zone: ZoneId) => Record<string, unknown>;
  className: string;
  label: string;
}) {
  return (
    <svg viewBox="0 0 200 400" className={className} role="group" aria-label={label}>
      <path d={NEUTRAL[side]} className="fill-surface stroke-line" strokeWidth={1.5} />
      {(Object.entries(ZONE_SHAPES[side]) as [ZoneId, string][]).map(([zone, d]) => (
        <path
          key={zone}
          d={d}
          data-zone={zone}
          strokeWidth={1.5}
          className={`outline-none transition-colors ${zoneClass(zone)}`}
          {...zoneProps?.(zone)}
        />
      ))}
    </svg>
  );
}

export function BodyMap(props: Props) {
  const [side, setSide] = useState<Side>('front');
  const sideLabel = side === 'front' ? ro.bodyMap.front : ro.bodyMap.back;

  if (props.mode === 'mini') {
    const zoneClass = (zone: ZoneId) =>
      props.highlighted.includes(zone) ? 'fill-brand-light/80 stroke-brand-light' : 'fill-surface-2 stroke-muted/40';
    return (
      <div className="flex justify-center gap-4" aria-hidden>
        <Figure side="front" zoneClass={zoneClass} className="h-40 w-auto" label={ro.bodyMap.front} />
        <Figure side="back" zoneClass={zoneClass} className="h-40 w-auto" label={ro.bodyMap.back} />
      </div>
    );
  }

  const toggle = (
    <div className="w-full">
      <Segmented
        value={side}
        onChange={setSide}
        options={[
          { value: 'front', label: ro.bodyMap.front },
          { value: 'back', label: ro.bodyMap.back },
        ]}
      />
    </div>
  );
  const figureClass = 'h-auto w-full max-w-xs touch-manipulation select-none';

  if (props.mode === 'coverage') {
    const { days, onInspect } = props;
    return (
      <div className="flex flex-col items-center gap-3">
        {toggle}
        <Figure
          side={side}
          label={sideLabel}
          className={figureClass}
          zoneClass={(zone) => `${COVERAGE_CLASS[coverageOf(days[zone])]} ${onInspect ? 'cursor-pointer' : ''}`}
          zoneProps={(zone) => ({
            role: onInspect ? 'button' : 'img',
            tabIndex: onInspect ? 0 : undefined,
            'aria-label': `${ro.zones[zone]}: ${ro.bodyMap.daysAgo(days[zone] ?? null)}`,
            onClick: onInspect ? () => onInspect(zone) : undefined,
            onKeyDown: onInspect
              ? (e: KeyboardEvent) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onInspect(zone);
                  }
                }
              : undefined,
          })}
        />
      </div>
    );
  }

  const { selected, onToggle } = props;
  return (
    <div className="flex flex-col items-center gap-3">
      {toggle}
      <Figure
        side={side}
        label={sideLabel}
        className={figureClass}
        zoneClass={(zone) =>
          `cursor-pointer focus-visible:stroke-text ${
            selected.includes(zone) ? 'fill-brand-light/80 stroke-brand-light' : 'fill-surface-2 stroke-muted/60 hover:fill-line'
          }`
        }
        zoneProps={(zone) => ({
          role: 'button',
          tabIndex: 0,
          'aria-pressed': selected.includes(zone),
          'aria-label': ro.zones[zone],
          onClick: () => onToggle(zone),
          onKeyDown: (e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggle(zone);
            }
          },
        })}
      />
    </div>
  );
}
