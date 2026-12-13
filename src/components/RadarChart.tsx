import { ATTRS, type StatScores } from "@/lib/xp";

type Props = {
  stats: StatScores;
  accent?: string;
  glow?: string;
  className?: string;
};

const SIZE = 300;
const CX = 150;
const CY = 150;
const RADIUS = 92;

function vertex(index: number, factor: number) {
  const angle = (Math.PI / 180) * (-90 + index * 60);
  return {
    x: CX + RADIUS * factor * Math.cos(angle),
    y: CY + RADIUS * factor * Math.sin(angle),
  };
}

function polygonPath(factor: number): string {
  return (
    ATTRS.map((_, i) => {
      const point = vertex(i, factor);
      return `${i === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    }).join(" ") + " Z"
  );
}

function dataPath(stats: StatScores): string {
  return (
    ATTRS.map((attr, i) => {
      const value = Math.min(100, Math.max(0, stats[attr.id])) / 100;
      const point = vertex(i, value);
      return `${i === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    }).join(" ") + " Z"
  );
}

export default function RadarChart({ stats, accent = "#4de8ff", glow = "rgba(77,232,255,0.55)", className = "" }: Props) {
  return (
    <svg
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={`h-auto w-full ${className}`}
      role="img"
      aria-label="Attribute radar chart"
    >
      <defs>
        <filter id="radar-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <radialGradient id="radar-fill" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.12" />
        </radialGradient>
      </defs>

      {/* grid rings */}
      {[0.25, 0.5, 0.75, 1].map((factor) => (
        <path
          key={factor}
          d={polygonPath(factor)}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth={factor === 1 ? 1.2 : 0.8}
        />
      ))}

      {/* spokes */}
      {ATTRS.map((_, i) => {
        const point = vertex(i, 1);
        return (
          <line
            key={i}
            x1={CX}
            y1={CY}
            x2={point.x}
            y2={point.y}
            stroke="rgba(255,255,255,0.12)"
            strokeWidth={0.8}
          />
        );
      })}

      {/* data polygon: glow pass then crisp pass */}
      <path d={dataPath(stats)} fill={glow} filter="url(#radar-glow)" opacity={0.7} />
      <path d={dataPath(stats)} fill="url(#radar-fill)" stroke={accent} strokeWidth={2} strokeLinejoin="round" />

      {/* vertices + labels */}
      {ATTRS.map((attr, i) => {
        const value = Math.min(100, Math.max(0, stats[attr.id])) / 100;
        const point = vertex(i, value);
        const label = vertex(i, 1.28);
        const anchor = label.x < CX - 8 ? "end" : label.x > CX + 8 ? "start" : "middle";
        return (
          <g key={attr.id}>
            <circle cx={point.x} cy={point.y} r={3.4} fill={accent} stroke="#0b1220" strokeWidth={1.4} />
            <text
              x={label.x}
              y={label.y - 2}
              textAnchor={anchor}
              fill="rgba(255,255,255,0.72)"
              fontSize="11"
              fontWeight={600}
            >
              {attr.label}
            </text>
            <text
              x={label.x}
              y={label.y + 11}
              textAnchor={anchor}
              fill={accent}
              fontSize="10"
              fontWeight={700}
            >
              {Math.round(stats[attr.id])}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
