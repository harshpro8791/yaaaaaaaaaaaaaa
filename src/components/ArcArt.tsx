type Props = {
  variant: "neon" | "forge" | "dawn" | "frost" | "storm" | "abyss" | "star";
  uid: string;
};

/** Hand-painted-style SVG scenery for arcs without raster art. */
export default function ArcArt({ variant, uid }: Props) {
  if (variant === "neon") {
    return (
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`sky-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0a0a1c" />
            <stop offset="60%" stopColor="#1b1440" />
            <stop offset="100%" stopColor="#2a1a55" />
          </linearGradient>
          <linearGradient id={`glow-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9aa8ff" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#9aa8ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="400" height="200" fill={`url(#sky-${uid})`} />
        <circle cx="300" cy="52" r="26" fill="#c3c9ff" opacity="0.85" />
        <circle cx="300" cy="52" r="40" fill={`url(#glow-${uid})`} />
        {/* skyline */}
        {[
          [0, 90, 46, 110], [40, 60, 34, 140], [70, 104, 40, 96], [104, 44, 30, 156],
          [130, 84, 44, 116], [170, 66, 26, 134], [192, 110, 40, 90], [228, 52, 34, 148],
          [258, 92, 42, 108], [296, 70, 30, 130], [322, 100, 40, 100], [358, 58, 42, 142],
        ].map(([x, y, w, h], i) => (
          <g key={i}>
            <rect x={x} y={y} width={w} height={h} fill="#0b0a18" />
            {Array.from({ length: 5 }).map((_, r) => (
              <rect
                key={r}
                x={x + 5 + (r % 2) * 12}
                y={y + 10 + r * 16}
                width="6"
                height="8"
                fill={r % 3 === 0 ? "#9aa8ff" : "#4a3f8f"}
                opacity={0.75}
              />
            ))}
          </g>
        ))}
        {/* neon signs */}
        <rect x="112" y="60" width="14" height="40" rx="3" fill="#ff6fa0" opacity="0.8" />
        <rect x="236" y="70" width="12" height="34" rx="3" fill="#4de8ff" opacity="0.8" />
        {/* rain */}
        {Array.from({ length: 26 }).map((_, i) => (
          <line
            key={i}
            x1={(i * 37) % 400}
            y1={(i * 53) % 150}
            x2={((i * 37) % 400) - 6}
            y2={((i * 53) % 150) + 16}
            stroke="#c3c9ff"
            strokeOpacity="0.22"
            strokeWidth="1"
          />
        ))}
        <rect y="150" width="400" height="50" fill="#05040c" />
        <rect y="148" width="400" height="4" fill="#9aa8ff" opacity="0.25" />
      </svg>
    );
  }

  if (variant === "forge") {
    return (
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`heat-${uid}`} cx="50%" cy="70%" r="70%">
            <stop offset="0%" stopColor="#ff8a4c" stopOpacity="0.55" />
            <stop offset="55%" stopColor="#7a2c15" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#120806" />
          </radialGradient>
        </defs>
        <rect width="400" height="200" fill="#120806" />
        <rect width="400" height="200" fill={`url(#heat-${uid})`} />
        {/* pillars */}
        {[20, 90, 300, 366].map((x, i) => (
          <rect key={i} x={x} y="0" width="22" height="200" fill="#0b0503" />
        ))}
        {/* molten channels */}
        <path d="M0 168h400v10H0Z" fill="#ff8a4c" opacity="0.85" />
        <path d="M60 178l40-26h60l30 26Z" fill="#ffb26b" opacity="0.7" />
        <path d="M240 178l34-22h52l26 22Z" fill="#ff8a4c" opacity="0.6" />
        {/* anvil silhouette */}
        <path d="M168 120h64l-10 14h-14v22h22v10h-60v-10h22v-22h-14Z" fill="#0b0503" />
        {/* sparks */}
        {Array.from({ length: 22 }).map((_, i) => (
          <circle
            key={i}
            cx={(i * 61) % 400}
            cy={40 + ((i * 47) % 110)}
            r={i % 4 === 0 ? 2.2 : 1.2}
            fill={i % 3 === 0 ? "#ffd23f" : "#ff8a4c"}
            opacity="0.8"
          />
        ))}
        <rect y="176" width="400" height="24" fill="#080302" />
      </svg>
    );
  }

  if (variant === "frost") {
    return (
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`fr-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0a1220" />
            <stop offset="60%" stopColor="#1d3a52" />
            <stop offset="100%" stopColor="#3f6f8f" />
          </linearGradient>
        </defs>
        <rect width="400" height="200" fill={`url(#fr-${uid})`} />
        <circle cx="90" cy="46" r="20" fill="#e8f4ff" opacity="0.9" />
        {/* ice spikes */}
        {[0, 60, 130, 210, 290, 350].map((x, i) => (
          <path key={i} d={`M${x} 200 L${x + 26} ${90 + (i % 3) * 22} L${x + 52} 200 Z`} fill="#0c1a2a" />
        ))}
        {[20, 100, 180, 260, 330].map((x, i) => (
          <path key={i} d={`M${x} 200 L${x + 16} ${120 + (i % 2) * 18} L${x + 32} 200 Z`} fill="#274b66" opacity="0.8" />
        ))}
        {/* snow */}
        {Array.from({ length: 24 }).map((_, i) => (
          <circle key={i} cx={(i * 53) % 400} cy={(i * 37) % 150} r={i % 4 === 0 ? 1.8 : 1} fill="#e8f4ff" opacity="0.7" />
        ))}
        <rect y="178" width="400" height="22" fill="#08101c" />
      </svg>
    );
  }

  if (variant === "storm") {
    return (
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`st-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#120d1c" />
            <stop offset="55%" stopColor="#2b2140" />
            <stop offset="100%" stopColor="#4a3a63" />
          </linearGradient>
        </defs>
        <rect width="400" height="200" fill={`url(#st-${uid})`} />
        {/* clouds */}
        {[40, 140, 250, 330].map((x, i) => (
          <ellipse key={i} cx={x} cy={40 + (i % 2) * 16} rx="60" ry="20" fill="#1a1428" opacity="0.9" />
        ))}
        {/* lightning */}
        <path d="M210 40l-16 44h20l-24 52 40-58h-20l18-38Z" fill="#ffd23f" />
        <path d="M90 60l-10 30h14l-16 36 28-40h-14l12-26Z" fill="#f5b94d" opacity="0.8" />
        {/* citadel */}
        <path d="M150 200v-70l20-16 20 16v70Z" fill="#0d0a16" />
        <path d="M230 200v-56l16-12 16 12v56Z" fill="#0d0a16" />
        <rect x="166" y="140" width="8" height="12" fill="#ffd23f" opacity="0.8" />
        {/* rain */}
        {Array.from({ length: 26 }).map((_, i) => (
          <line key={i} x1={(i * 41) % 400} y1={(i * 29) % 160} x2={((i * 41) % 400) - 5} y2={((i * 29) % 160) + 14} stroke="#c3b8e8" strokeOpacity="0.25" />
        ))}
        <rect y="180" width="400" height="20" fill="#0a0714" />
      </svg>
    );
  }

  if (variant === "abyss") {
    return (
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`ab-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#04121c" />
            <stop offset="55%" stopColor="#06283a" />
            <stop offset="100%" stopColor="#02090f" />
          </linearGradient>
        </defs>
        <rect width="400" height="200" fill={`url(#ab-${uid})`} />
        {/* light shafts */}
        <path d="M120 0l40 200h-24L104 0Z" fill="#7fd4ff" opacity="0.1" />
        <path d="M250 0l30 200h-20L236 0Z" fill="#7fd4ff" opacity="0.08" />
        {/* bubbles */}
        {Array.from({ length: 20 }).map((_, i) => (
          <circle key={i} cx={(i * 67) % 400} cy={30 + ((i * 43) % 150)} r={i % 5 === 0 ? 3 : 1.6} fill="#9fe0ff" opacity="0.4" />
        ))}
        {/* trench walls */}
        <path d="M0 200V60l50 30 30 60 20 50Z" fill="#020a10" />
        <path d="M400 200V70l-46 26-28 56-18 48Z" fill="#020a10" />
        {/* glow creature */}
        <circle cx="200" cy="120" r="6" fill="#ffd23f" opacity="0.9" />
        <circle cx="200" cy="120" r="14" fill="#ffd23f" opacity="0.2" />
        <rect y="182" width="400" height="18" fill="#01060a" />
      </svg>
    );
  }

  if (variant === "star") {
    return (
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={`sr-${uid}`} cx="50%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#2b2140" />
            <stop offset="60%" stopColor="#140f22" />
            <stop offset="100%" stopColor="#070510" />
          </radialGradient>
        </defs>
        <rect width="400" height="200" fill={`url(#sr-${uid})`} />
        {/* stars */}
        {Array.from({ length: 46 }).map((_, i) => (
          <circle key={i} cx={(i * 83) % 400} cy={(i * 47) % 160} r={i % 7 === 0 ? 2 : 1} fill={i % 5 === 0 ? "#ffd23f" : "#ffffff"} opacity={0.4 + (i % 4) * 0.15} />
        ))}
        {/* shooting star */}
        <path d="M300 30L210 78" stroke="#ffe3a8" strokeWidth="2" strokeLinecap="round" />
        <circle cx="300" cy="30" r="3" fill="#ffe3a8" />
        {/* constellation */}
        <path d="M60 60l40 22 34-16 40 30" stroke="#f5b94d" strokeOpacity="0.5" fill="none" />
        {[[60, 60], [100, 82], [134, 66], [174, 96]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="2.4" fill="#f5b94d" />
        ))}
        {/* horizon */}
        <path d="M0 200v-40l70-16 90 20 110-24 130 22v38Z" fill="#0a0714" />
        <rect y="184" width="400" height="16" fill="#060410" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`dawn-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d2530" />
          <stop offset="45%" stopColor="#c96a3f" />
          <stop offset="75%" stopColor="#ffc76b" />
          <stop offset="100%" stopColor="#ffe3a8" />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill={`url(#dawn-${uid})`} />
      <circle cx="250" cy="120" r="30" fill="#fff3d6" />
      <circle cx="250" cy="120" r="52" fill="#ffc76b" opacity="0.35" />
      {/* cloud sea */}
      {[
        [0, 132, 120, 26], [90, 142, 150, 30], [210, 136, 140, 26], [320, 146, 100, 28],
        [40, 158, 160, 30], [180, 164, 170, 30], [300, 160, 120, 30],
      ].map(([x, y, w, h], i) => (
        <ellipse key={i} cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill="#ffe9c4" opacity={0.5 + (i % 3) * 0.15} />
      ))}
      {/* cliff + figure */}
      <path d="M0 200V120l46 10 22 26 14 44Z" fill="#160f0c" />
      <path d="M52 118c3-8 8-12 12-12s9 4 12 12l-6 4h-12Z" fill="#0b0705" />
      <rect x="60" y="120" width="8" height="18" fill="#0b0705" />
      <rect y="182" width="400" height="18" fill="#120b08" />
    </svg>
  );
}
