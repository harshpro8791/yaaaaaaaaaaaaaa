"use client";

import { useEffect, useState } from "react";

import { HAPTIC, haptic } from "@/lib/haptics";
import { subscribeInApp, type InAppNotice } from "@/lib/notify";

const TONE_ICON: Record<InAppNotice["tone"], string> = {
  quote: "✨",
  warn: "⚠️",
  alarm: "⏰",
  info: "🔔",
};

/** Heads-up notification banner that drops in from the top of the app. */
export default function InAppBanner() {
  const [queue, setQueue] = useState<InAppNotice[]>([]);

  useEffect(
    () =>
      subscribeInApp((notice) => {
        haptic(notice.tone === "warn" || notice.tone === "alarm" ? HAPTIC.error : HAPTIC.open);
        setQueue((q) => [...q.slice(-2), notice]);
      }),
    [],
  );

  const current = queue[0];

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setQueue((q) => q.slice(1)), current.tone === "warn" ? 7500 : 5500);
    return () => clearTimeout(timer);
  }, [current]);

  if (!current) return null;
  const warn = current.tone === "warn" || current.tone === "alarm";

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[90] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+8px)]">
      <button
        key={current.id}
        type="button"
        onClick={() => setQueue((q) => q.slice(1))}
        className={`banner-drop pointer-events-auto w-full max-w-[372px] rounded-[20px] border app-sheet px-3 py-2.5 text-left shadow-[0_18px_40px_-18px_rgba(0,0,0,0.85)] ${
          warn ? "border-[#ff5f6d]/45" : "app-line"
        }`}
        aria-live="polite"
      >
        <div className="flex items-start gap-2.5">
          {current.icon ? (
            <img
              src={current.icon}
              alt=""
              width={38}
              height={38}
              decoding="async"
              className="h-[38px] w-[38px] shrink-0 rounded-xl object-cover object-top"
            />
          ) : (
            <span
              className={`grid h-[38px] w-[38px] shrink-0 place-items-center rounded-xl text-[18px] ${
                warn ? "bg-[#ff5f6d]/15" : "app-acsoft"
              }`}
            >
              {TONE_ICON[current.tone]}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.16em] app-faint">
              <span>habits.</span>
              <span>now</span>
            </p>
            <p className={`mt-0.5 truncate text-[12.5px] font-semibold ${warn ? "text-[#ff6b5b]" : "app-tx"}`}>
              {current.title}
            </p>
            <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug app-soft">{current.body}</p>
          </div>
        </div>
      </button>
    </div>
  );
}
