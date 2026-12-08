import type { ZoneId } from '@stretchmate/content';
import { useState, type KeyboardEvent } from 'react';
import { ro } from '../i18n/ro';
import { Segmented } from './ui';

type Point = [x: number, y: number];
type Side = 'front' | 'back';

// Closed Catmull-Rom spline through the points, so muscle groups read as soft organic shapes.
function smooth(points: Point[]): string {
  const n = points.length;
  const p = (i: number) => points[(i + n) % n]!;
  let d = `M${p(0)[0]},${p(0)[1]}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const c1: Point = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Point = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return `${d}Z`;
}

const mirror = (points: Point[]): Point[] => points.map(([x, y]) => [200 - x, y]);
const pair = (left: Point[]) => smooth(left) + smooth(mirror(left));
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx},${cy}a${rx},${ry} 0 1 0 ${2 * rx},0a${rx},${ry} 0 1 0 ${-2 * rx},0Z`;

// Left half of the body outline (top of the neck down the arm and leg, back up to the crotch), mirrored for the right.
const OUTLINE_LEFT: Point[] = [
  [90, 50], [89, 62], [72, 71], [54, 77], [42, 87], [37, 104], [33, 124], [31, 150], [29, 170], [25, 196], [23, 222],
  [27, 242], [24, 254], [28, 268], [37, 273], [44, 264], [44, 247], [43, 238], [47, 214], [51, 190], [55, 170],
  [59, 146], [62, 126], [64, 142], [67, 168], [69, 186], [65, 206], [63, 228], [61, 258], [65, 290], [69, 308],
  [67, 334], [71, 362], [77, 390], [73, 403], [80, 410], [94, 408], [94, 397], [92, 386], [94, 350], [94, 320],
  [96, 304], [98, 270], [100, 242],
];
const OUTLINE = smooth([...OUTLINE_LEFT, ...mirror(OUTLINE_LEFT).reverse().slice(1)]);
const HEAD = ellipse(100, 30, 18, 22);

// Muscle groups drawn inside the outline on a 200×420 grid, shown up to 320 px wide (1.6 px per unit).
const SHAPES = {
  shoulder: [[68, 76], [56, 80], [45, 90], [41, 106], [45, 118], [55, 112], [64, 100], [69, 88]] as Point[],
  arm: [[37, 124], [57, 120], [60, 134], [57, 160], [53, 168], [33, 168], [32, 148]] as Point[],
  forearm: [[31, 175], [52, 175], [50, 196], [45, 224], [31, 234], [27, 212], [28, 190]] as Point[],
  chest: [[74, 84], [98, 88], [98, 120], [86, 128], [72, 122], [70, 104]] as Point[],
  quad: [[68, 214], [82, 232], [97, 240], [96, 268], [92, 292], [84, 302], [72, 298], [66, 272], [64, 240]] as Point[],
  lat: [[68, 108], [86, 128], [96, 140], [94, 166], [82, 174], [70, 158], [64, 132]] as Point[],
  glute: [[70, 198], [98, 202], [99, 220], [95, 236], [80, 240], [67, 230], [65, 212]] as Point[],
  hamstring: [[66, 242], [80, 246], [97, 246], [95, 278], [89, 298], [76, 300], [68, 280]] as Point[],
  calf: [[70, 318], [92, 318], [95, 338], [90, 362], [82, 370], [74, 364], [68, 340]] as Point[],
};

const NEUTRAL: Record<Side, string> = {
  front: OUTLINE + HEAD,
  back: OUTLINE + HEAD,
};

const ZONE_SHAPES: Record<Side, Partial<Record<ZoneId, string>>> = {
  front: {
    neck: smooth([[89, 52], [111, 52], [113, 64], [128, 74], [100, 82], [72, 74], [87, 64]]),
    shoulders: pair(SHAPES.shoulder),
    chest: pair(SHAPES.chest),
    arms: pair(SHAPES.arm),
    forearms: pair(SHAPES.forearm),
    core: smooth([[78, 132], [100, 129], [122, 132], [124, 160], [120, 188], [100, 194], [80, 188], [76, 160]]),
    hips: smooth([[74, 192], [100, 198], [126, 192], [132, 210], [120, 230], [100, 236], [80, 230], [68, 210]]),
    quads: pair(SHAPES.quad),
  },
  back: {
    neck: smooth([[89, 50], [111, 50], [114, 76], [100, 80], [86, 76]]),
    upper_back: smooth([[86, 80], [100, 82], [114, 80], [134, 84], [124, 104], [110, 128], [100, 136], [90, 128], [76, 104], [66, 84]]),
    shoulders: pair(SHAPES.shoulder),
    lats: pair(SHAPES.lat),
    arms: pair(SHAPES.arm),
    lower_back: smooth([[86, 168], [100, 146], [114, 168], [120, 192], [100, 198], [80, 192]]),
    glutes: pair(SHAPES.glute),
    hamstrings: pair(SHAPES.hamstring),
    calves: pair(SHAPES.calf),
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
    <svg viewBox="0 0 200 420" className={className} role="group" aria-label={label}>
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
