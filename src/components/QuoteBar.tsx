"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { HAPTIC, haptic } from "@/lib/haptics";
import { SYSTEM_QUOTES } from "@/lib/quotes-pool";

/**
 * Quotes-only banner. The quote pool is shuffled once per page load (after
 * mount, so server HTML stays deterministic); swipe or use the arrows to move
 * between quotes.
 */
export default function QuoteBar() {
  const [deck, setDeck] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const dragX = useRef(0);

  useEffect(() => {
    setDeck([...SYSTEM_QUOTES].sort(() => Math.random() - 0.5));
    setIndex(0);
  }, []);

  const total = deck.length;

  const go = useCallback(
    (next: number) => {
      if (total === 0) return;
      haptic(HAPTIC.tap);
      setIndex(((next % total) + total) % total);
    },
    [total],
  );

  const onPointerDown = (event: React.PointerEvent) => {
    startX.current = event.clientX;
    dragX.current = 0;
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (startX.current === null) return;
    dragX.current = event.clientX - startX.current;
  };

  const endDrag = () => {
    if (startX.current === null) return;
    const delta = dragX.current;
    startX.current = null;
    dragX.current = 0;
    if (Math.abs(delta) > 45) go(delta < 0 ? index + 1 : index - 1);
  };

  const quote = total > 0 ? deck[index] : null;

  return (
    <section
      className="relative overflow-hidden rounded-[24px] border app-line app-card"
      aria-label="Daily quote"
      aria-live="polite"
    >
      <div
        className="pointer-events-none absolute -right-20 -top-24 h-60 w-60 rounded-full"
        style={{ background: "radial-gradient(circle, var(--ac) 0%, transparent 68%)", opacity: 0.2 }}
      />

      <div className="relative flex items-center justify-between px-4 pt-3.5">
        <span className="text-[9px] font-semibold uppercase tracking-[0.24em] app-ac-tx">
          Daily quote
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => go(index - 1)}
            aria-label="Previous quote"
            className="tap grid h-7 w-7 place-items-center rounded-full border app-line app-card2 app-soft"
          >
            <ChevronLeftIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => go(index + 1)}
            aria-label="Next quote"
            className="tap grid h-7 w-7 place-items-center rounded-full border app-line app-card2 app-soft"
          >
            <ChevronRightIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div
        className="relative flex min-h-[92px] touch-pan-y select-none items-start gap-2 px-4 pb-2 pt-2"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
      >
        <span className="-mt-1 text-[42px] font-semibold leading-none app-ac-tx" aria-hidden="true">
          “
        </span>
        {quote ? (
          <p key={index} className="animate-fade pt-1.5 text-[16px] font-semibold leading-[1.4] app-tx">
            {quote}
          </p>
        ) : (
          <div className="w-full space-y-2 pt-2.5">
            <div className="h-3.5 w-full animate-pulse rounded-full app-card2" />
            <div className="h-3.5 w-2/3 animate-pulse rounded-full app-card2" />
          </div>
        )}
      </div>

      <div className="relative flex items-center justify-between px-4 pb-3">
        <p className="text-[8.5px] font-medium uppercase tracking-[0.14em] app-faint">
          swipe for a new quote
        </p>
        <p className="text-[8.5px] font-medium uppercase tracking-[0.14em] app-faint tabular-nums">
          {total > 0 ? `${index + 1} / ${total}` : ""}
        </p>
      </div>
    </section>
  );
}
