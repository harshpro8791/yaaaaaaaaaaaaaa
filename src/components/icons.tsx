import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = (props: IconProps) => ({
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  ...props,
});

export function CheckIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M4.5 12.5 9.3 17l10.2-10.3" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function FlameIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M12 3c1.9 3.2.6 4.7-.6 6.1-1 1.2-1.6 2.2-.8 3.4.5.8 1.6 1 2.2.2.7-.9.5-2 .5-2 2.2 1.4 3.4 3.2 3.4 5.2A6.7 6.7 0 0 1 12 21a6.7 6.7 0 0 1-6.7-6.6c0-3 1.9-5.4 3.4-7.1C10.6 5.2 11.6 4.2 12 3Z" />
    </svg>
  );
}

export function PencilIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M4 20h4l10.5-10.5a2.5 2.5 0 0 0-3.5-3.5L4.5 16.5 4 20Z" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M4 7h16M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7M6.5 7l.8 12a1.6 1.6 0 0 0 1.6 1.5h6.2a1.6 1.6 0 0 0 1.6-1.5l.8-12M10 11v6M14 11v6" />
    </svg>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5Z" />
    </svg>
  );
}

export function ChartIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M4 20V4M4 20h16M8 16v-4M12.5 16V8.5M17 16v-6" />
    </svg>
  );
}

export function ListIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />
    </svg>
  );
}

export function GridIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <rect x="4" y="4" width="4.5" height="4.5" rx="1.2" />
      <rect x="9.75" y="4" width="4.5" height="4.5" rx="1.2" />
      <rect x="15.5" y="4" width="4.5" height="4.5" rx="1.2" />
      <rect x="4" y="9.75" width="4.5" height="4.5" rx="1.2" />
      <rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1.2" fill="currentColor" />
      <rect x="15.5" y="9.75" width="4.5" height="4.5" rx="1.2" />
      <rect x="4" y="15.5" width="4.5" height="4.5" rx="1.2" />
      <rect x="9.75" y="15.5" width="4.5" height="4.5" rx="1.2" />
      <rect x="15.5" y="15.5" width="4.5" height="4.5" rx="1.2" fill="currentColor" />
    </svg>
  );
}

export function TimerIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <circle cx="12" cy="13.5" r="7" />
      <path d="M12 10.3v3.2l2.2 2.2M9.5 2.5h5M12 2.5v4" />
    </svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M9 5.5v13M15 5.5v13" strokeWidth={2.8} />
    </svg>
  );
}

export function ResetIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M4.5 9a8 8 0 1 1-1.2 5.8M4.5 4.5V9H9" />
    </svg>
  );
}

export function SkipIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M5.5 5.5v13l7.5-6.5-7.5-6.5ZM17 5.5v13" />
    </svg>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" />
    </svg>
  );
}

export function LockIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M14.5 5 8 12l6.5 7" />
    </svg>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M9.5 5 16 12l-6.5 7" />
    </svg>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M12 3.5l1.6 4.6 4.6 1.6-4.6 1.6L12 16l-1.6-4.7L5.8 9.7l4.6-1.6L12 3.5ZM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </svg>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <svg aria-hidden="true" {...base(props)}>
      <path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 3.2.8 4.7 1.5 5.7.4.6 0 1.3-.7 1.3H5.7c-.7 0-1.1-.7-.7-1.3.7-1 1.5-2.5 1.5-5.7ZM10 19.5a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}
