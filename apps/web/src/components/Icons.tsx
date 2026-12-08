import type { Equipment, Intensity } from '@stretchmate/content';
import type { ReactNode, SVGProps } from 'react';

function Svg({ children, size = 32, ...props }: { children: ReactNode; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

export const NoEquipmentIcon = () => (
  <Svg>
    <circle cx="16" cy="6" r="2.5" />
    <path d="M16 9v10M16 12l-6-3M16 12l5 4M16 19l-4 9M16 19l4 9" />
  </Svg>
);

const EQUIPMENT_ICONS: Record<Equipment, ReactNode> = {
  wall: (
    <Svg>
      <path d="M5 27h22M7 5h18v22H7z" />
      <path d="M7 11h18M7 17h18M7 23h18M13 5v6M19 11v6M13 17v6M19 23v4" />
    </Svg>
  ),
  chair: (
    <Svg>
      <path d="M10 4v15M10 19h13M10 15h13M12 19v9M21 19v9" />
    </Svg>
  ),
  foam_roller: (
    <Svg>
      <ellipse cx="8" cy="16" rx="4" ry="7" />
      <path d="M8 9h16a4 7 0 0 1 0 14H8" />
      <path d="M14 9v14M19 9v14" />
    </Svg>
  ),
  band: (
    <Svg>
      <path d="M6 10c6-6 14-6 20 0M6 22c6 6 14 6 20 0" />
      <path d="M6 10c-2 4-2 8 0 12M26 10c2 4 2 8 0 12" />
    </Svg>
  ),
  yoga_block: (
    <Svg>
      <path d="M5 12l11-5 11 5v9l-11 5-11-5z" />
      <path d="M5 12l11 5 11-5M16 17v9" />
    </Svg>
  ),
  stick: (
    <Svg>
      <path d="M6 26L26 6" strokeWidth={2.6} />
    </Svg>
  ),
  bar: (
    <Svg>
      <path d="M3 8h26M6 8v20M26 8v20" />
      <path d="M12 8v6M20 8v6" />
    </Svg>
  ),
  bench: (
    <Svg>
      <path d="M4 14h24v4H4zM8 18v9M24 18v9M16 18v5" />
    </Svg>
  ),
};

export const equipmentIcon = (e: Equipment) => EQUIPMENT_ICONS[e];

const INTENSITY_ICONS: Record<Intensity, ReactNode> = {
  calm: (
    <Svg size={26}>
      <path d="M4 18c3-4 6-4 8 0s5 4 8 0 6-4 8 0" />
      <path d="M4 12c3-4 6-4 8 0s5 4 8 0 6-4 8 0" opacity={0.5} />
    </Svg>
  ),
  standard: (
    <Svg size={26}>
      <path d="M7 24v-6M13 24v-10M19 24v-14M25 24v-18" />
    </Svg>
  ),
  dynamic: (
    <Svg size={26}>
      <path d="M18 3L7 18h8l-2 11 12-16h-8z" />
    </Svg>
  ),
};

export const intensityIcon = (i: Intensity) => INTENSITY_ICONS[i];

export const ClockIcon = () => (
  <Svg size={26}>
    <circle cx="16" cy="16" r="11" />
    <path d="M16 10v6l4 3" />
  </Svg>
);

export const TargetIcon = () => (
  <Svg size={26}>
    <circle cx="16" cy="16" r="11" />
    <circle cx="16" cy="16" r="6" />
    <circle cx="16" cy="16" r="1.5" />
  </Svg>
);

export const EquipmentStepIcon = () => (
  <Svg size={26}>
    <path d="M4 16h24M7 11v10M10 9v14M22 9v14M25 11v10" />
  </Svg>
);

export const DynamicKindIcon = () => (
  <Svg size={26}>
    <path d="M6 22c4-10 8-12 10-12s6 2 10 12" />
    <path d="M22 6l4 4-4 4" />
  </Svg>
);

export const StaticKindIcon = () => (
  <Svg size={26}>
    <path d="M9 4h14M9 28h14" />
    <path d="M10 4c0 7 12 7 12 12s-12 5-12 12M22 4c0 7-12 7-12 12s12 5 12 12" />
  </Svg>
);

export const HomeIcon = () => (
  <Svg size={24}>
    <path d="M10 8l14 8-14 8z" />
    <circle cx="16" cy="16" r="13" />
  </Svg>
);

export const CalendarIcon = () => (
  <Svg size={24}>
    <rect x="5" y="7" width="22" height="20" rx="3" />
    <path d="M5 13h22M11 4v6M21 4v6" />
  </Svg>
);

export const BodyIcon = () => (
  <Svg size={24}>
    <circle cx="16" cy="6" r="3" />
    <path d="M10 11h12l-2 8h-8zM12 19l-1 9M20 19l1 9M10 11l-4 8M22 11l4 8" />
  </Svg>
);

export const TestsIcon = () => (
  <Svg size={24}>
    <path d="M7 26V16M13 26V10M19 26V14M25 26V6" />
  </Svg>
);

export const SettingsIcon = () => (
  <Svg size={24}>
    <circle cx="16" cy="16" r="4" />
    <path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8" />
  </Svg>
);

export const ChevronIcon = () => (
  <Svg size={20}>
    <path d="M12 8l8 8-8 8" />
  </Svg>
);
