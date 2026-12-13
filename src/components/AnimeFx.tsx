"use client";

import { useEffect } from "react";

type Props = {
  kind: "open" | "close";
  onDone: () => void;
};

const SPEED_LINES = Array.from({ length: 18 }).map((_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  return {
    x1: 200 + Math.cos(angle) * 90,
    y1: 400 + Math.sin(angle) * 160,
    x2: 200 + Math.cos(angle) * 420,
    y2: 400 + Math.sin(angle) * 760,
    accent: i % 4 === 0,
    strong: i % 3 === 0,
  };
});

/**
 * Anime "fight cut" transition: speed lines, an X slash, an impact star, a
 * flash and a screen shake. Every layer animates only transform/opacity so it
 * runs on the GPU compositor — smooth even in Android WebViews.
 */
export default function AnimeFx({ kind, onDone }: Props) {
  useEffect(() => {
    const timer = setTimeout(onDone, kind === "open" ? 480 : 420);
    return () => clearTimeout(timer);
  }, [kind, onDone]);

  return (
    <div className="fx-root pointer-events-auto absolute inset-0 z-[85] overflow-hidden" aria-hidden="true">
      <div className={`fx-bg absolute inset-0 ${kind === "open" ? "fx-bg-open" : "fx-bg-close"}`} />

      <div className="fx-shake absolute inset-0">
        <svg
          viewBox="0 0 400 800"
          preserveAspectRatio="xMidYMid slice"
          className="fx-speed absolute inset-0 h-full w-full"
        >
          {SPEED_LINES.map((line, i) => (
            <line
              key={i}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke={line.accent ? "#4de8ff" : "#ffffff"}
              strokeOpacity={line.strong ? 0.5 : 0.24}
              strokeWidth={line.strong ? 3 : 1.4}
            />
          ))}
        </svg>

        <div className="fx-slash fx-slash-1" />
        <div className="fx-slash fx-slash-2" />

        <svg
          viewBox="0 0 200 200"
          className="fx-impact absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2"
        >
          <path
            d="M100 8l14 62 60-30-40 52 62 12-62 12 40 52-60-30-14 62-14-62-60 30 40-52-62-12 62-12-40-52 60 30Z"
            fill="#ffffff"
          />
          <path
            d="M100 34l10 44 42-21-28 37 44 8-44 8 28 37-42-21-10 44-10-44-42 21 28-37-44-8 44-8-28-37 42 21Z"
            fill="#4de8ff"
          />
        </svg>
      </div>

      <div className="fx-flash absolute inset-0 bg-white" />
    </div>
  );
}
