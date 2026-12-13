"use client";

import { useEffect, useRef, useState } from "react";

import { focusControls, getFocus, subscribeFocus, type FocusLive } from "@/lib/focus-status";
import { HAPTIC, haptic } from "@/lib/haptics";
import {
  keepAliveActive,
  setMediaHandlers,
  setNowPlaying,
  setNowPlayingPosition,
  stopKeepAlive,
} from "@/lib/media-session";
import { getCutoutInfo, getIslandMode, ISLAND_EVENT } from "@/lib/native";
import { SOUND_LIST, soundEngine, type SoundId } from "@/lib/sounds";

type Props = {
  onOpenFocus: () => void;
  /** "06:30" when the wake-up alarm is armed, else null. */
  alarmLabel: string | null;
};

function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Dynamic-Island style live activity for Focus: a black pill at the top of
 * every tab while a timer or sound runs. Also mirrors the session to the
 * system media controls (Android media notification, iPhone Dynamic Island /
 * lock screen Now Playing).
 */
export default function FocusIsland({ onOpenFocus, alarmLabel }: Props) {
  const [focus, setFocus] = useState<FocusLive>(() => getFocus());
  const [sounds, setSounds] = useState<SoundId[]>(() => soundEngine.getPlaying());
  const [expanded, setExpanded] = useState(false);
  const lastKey = useRef("");
  const [allowed, setAllowed] = useState(false);
  const [centerX, setCenterX] = useState(0.5);

  // Auto = only on punch-hole camera phones (not waterdrop / wide notches).
  useEffect(() => {
    let alive = true;
    const apply = () => {
      const mode = getIslandMode();
      void getCutoutInfo().then((info) => {
        if (!alive) return;
        setCenterX(info.kind === "punch-hole" ? info.centerX : 0.5);
        setAllowed(mode === "always" || (mode === "auto" && info.kind === "punch-hole"));
      });
    };
    apply();
    window.addEventListener(ISLAND_EVENT, apply);
    return () => {
      alive = false;
      window.removeEventListener(ISLAND_EVENT, apply);
    };
  }, []);

  useEffect(() => subscribeFocus(setFocus), []);
  useEffect(() => soundEngine.subscribe(setSounds), []);

  // System media buttons → timer / sounds.
  useEffect(() => {
    setMediaHandlers({
      play: () => {
        if (getFocus().status === "paused") focusControls()?.toggle();
      },
      pause: () => {
        if (getFocus().status === "running") focusControls()?.toggle();
      },
      stop: () => {
        focusControls()?.reset();
        soundEngine.stopAll();
      },
    });
    return () => setMediaHandlers({});
  }, []);

  const timerActive = focus.status !== "idle";
  const active = timerActive || sounds.length > 0;
  const shown = focus.stopwatch ? focus.elapsedMs : focus.remainingMs;
  const soundNames = sounds.map((id) => SOUND_LIST.find((s) => s.id === id)?.name ?? id);

  // Mirror to the system "Now Playing" surface (throttled to whole seconds).
  useEffect(() => {
    if (active) {
      const title = timerActive
        ? `${focus.status === "paused" ? "⏸ " : ""}${focus.phaseLabel} · ${clock(shown)}`
        : `🎧 ${soundNames.join(" + ")}`;
      const artist = timerActive ? (soundNames.length ? soundNames.join(" + ") : "habits. focus") : "Focus sounds";
      const key = `${title}|${artist}|${focus.status}`;
      if (key === lastKey.current) return;
      lastKey.current = key;
      setNowPlaying({ title, artist }, focus.status === "paused" ? "paused" : "playing");
      if (timerActive && !focus.stopwatch && focus.totalMs > 0) {
        setNowPlayingPosition(focus.totalMs / 1000, (focus.totalMs - focus.remainingMs) / 1000);
      }
      return;
    }
    lastKey.current = "";
    if (alarmLabel && keepAliveActive()) {
      setNowPlaying({ title: `⏰ Alarm set · ${alarmLabel}`, artist: "Keep habits. open — it will ring" }, "playing");
    } else if (!alarmLabel) {
      stopKeepAlive();
    }
  }, [active, timerActive, focus.status, focus.phaseLabel, focus.stopwatch, focus.totalMs, focus.remainingMs, shown, soundNames, alarmLabel]);

  useEffect(() => {
    if (!active) setExpanded(false);
  }, [active]);

  if (!active || !allowed) return null;

  const icon = timerActive ? (focus.mode === "pomodoro" ? "🍅" : "⏱") : "🎧";

  return (
    <>
      {expanded ? (
        <button
          type="button"
          aria-label="Close live activity"
          onClick={() => setExpanded(false)}
          className="absolute inset-0 z-[59] cursor-default"
        />
      ) : null}

      <div
        className="pointer-events-none absolute top-0 z-[60] pt-[calc(env(safe-area-inset-top)+6px)]"
        style={{ left: `${(expanded ? 0.5 : centerX) * 100}%`, transform: "translateX(-50%)" }}
      >
        {expanded ? (
          <div className="island-open pointer-events-auto w-[312px] rounded-[28px] border border-white/10 bg-black p-3.5 text-white shadow-[0_20px_44px_-16px_rgba(0,0,0,0.9)]">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/10 text-[20px]">
                {icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-white/50">
                  {timerActive ? `${focus.phaseLabel}${focus.status === "paused" ? " · paused" : ""}` : "Focus sounds"}
                </p>
                <p className="text-[26px] font-semibold leading-tight tabular-nums">
                  {timerActive ? clock(shown) : soundNames.length > 1 ? "Mixing" : "Playing"}
                </p>
              </div>
              {sounds.length > 0 ? (
                <span className="flex h-6 items-end gap-[3px]" aria-hidden="true">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="eq-bar h-6 w-[3px] rounded-full" style={{ background: "var(--ac-bright, #f5b94d)", animationDelay: `${i * 140}ms` }} />
                  ))}
                </span>
              ) : null}
            </div>

            {soundNames.length > 0 ? (
              <p className="mt-2.5 truncate text-[11px] text-white/60">🎧 {soundNames.join(" · ")}</p>
            ) : null}

            <div className="mt-3 grid grid-cols-3 gap-2">
              {timerActive ? (
                <button
                  type="button"
                  onClick={() => {
                    haptic(HAPTIC.toggle);
                    focusControls()?.toggle();
                  }}
                  className="tap rounded-2xl bg-white/10 py-2.5 text-[11.5px] font-semibold"
                >
                  {focus.status === "running" ? "⏸ Pause" : "▶ Resume"}
                </button>
              ) : (
                <span />
              )}
              {sounds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    haptic(HAPTIC.tap);
                    soundEngine.stopAll();
                  }}
                  className="tap rounded-2xl bg-white/10 py-2.5 text-[11.5px] font-semibold"
                >
                  🔇 Stop
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => {
                  haptic(HAPTIC.tap);
                  setExpanded(false);
                  onOpenFocus();
                }}
                className="tap rounded-2xl py-2.5 text-[11.5px] font-semibold text-black"
                style={{ background: "var(--ac-bright, #f5b94d)" }}
              >
                Open
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              haptic(HAPTIC.tap);
              setExpanded(true);
            }}
            aria-label="Focus live activity"
            className="island-pill pointer-events-auto flex h-[30px] min-w-[132px] items-center justify-between gap-2.5 rounded-full border border-white/10 bg-black px-3 text-white shadow-[0_10px_24px_-12px_rgba(0,0,0,0.9)]"
          >
            <span className="text-[13px] leading-none">{icon}</span>
            <span className="text-[12.5px] font-semibold tabular-nums">
              {timerActive ? clock(shown) : soundNames[0]}
            </span>
            {sounds.length > 0 ? (
              <span className="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="eq-bar h-3.5 w-[2.5px] rounded-full" style={{ background: "var(--ac-bright, #f5b94d)", animationDelay: `${i * 150}ms` }} />
                ))}
              </span>
            ) : (
              <span
                className={`h-2 w-2 rounded-full ${focus.status === "running" ? "animate-pulse" : ""}`}
                style={{ background: focus.status === "running" ? "var(--ac-bright, #f5b94d)" : "rgba(255,255,255,0.4)" }}
              />
            )}
          </button>
        )}
      </div>
    </>
  );
}
