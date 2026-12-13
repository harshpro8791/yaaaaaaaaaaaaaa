"use client";

import { useEffect, useMemo, useState } from "react";

import { HAPTIC, haptic } from "@/lib/haptics";
import {
  makeProblem,
  MATH_COUNT,
  startRinging,
  stopRinging,
  TILE_COUNT,
  type AlarmLevel,
  type AlarmMission,
  type MathProblem,
} from "@/lib/alarm";
import { SYSTEM_QUOTES } from "@/lib/quotes-pool";

type Props = {
  mission: AlarmMission;
  level: AlarmLevel;
  test?: boolean;
  canSnooze: boolean;
  onDone: () => void;
  onSnooze: () => void;
};

type Stage = "math" | "tiles" | "success";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓"];

function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* ignore */
  }
}

/** Full-screen ringing alarm. It only stops after the wake-up mission. */
export default function AlarmRinging({ mission, level, test = false, canSnooze, onDone, onSnooze }: Props) {
  const firstStage: Stage = mission === "tiles" ? "tiles" : "math";
  const [stage, setStage] = useState<Stage>(firstStage);
  const [needsTap, setNeedsTap] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const [problem, setProblem] = useState<MathProblem>(() => makeProblem(level));
  const [input, setInput] = useState("");
  const [solved, setSolved] = useState(0);
  const [shake, setShake] = useState(0);

  const [hits, setHits] = useState(0);
  const [target, setTarget] = useState(() => Math.floor(Math.random() * 16));
  const [miss, setMiss] = useState<number | null>(null);

  const quote = useMemo(() => SYSTEM_QUOTES[Math.floor(Math.random() * SYSTEM_QUOTES.length)], []);

  useEffect(() => {
    void startRinging().then((ok) => setNeedsTap(!ok));
    const clock = setInterval(() => setNow(new Date()), 1000);
    return () => {
      clearInterval(clock);
      stopRinging();
    };
  }, []);

  useEffect(() => {
    if (stage === "success") {
      stopRinging();
      haptic(HAPTIC.success);
    }
  }, [stage]);

  const finishStage = () => {
    if (stage === "math" && mission === "mix") setStage("tiles");
    else setStage("success");
  };

  const press = (key: string) => {
    if (key === "⌫") {
      setInput((v) => v.slice(0, -1));
      return;
    }
    if (key === "✓") {
      if (!input) return;
      if (Number(input) === problem.answer) {
        buzz(30);
        const next = solved + 1;
        setSolved(next);
        setInput("");
        if (next >= MATH_COUNT[level]) finishStage();
        else setProblem(makeProblem(level));
      } else {
        buzz([120, 60, 120]);
        setShake((n) => n + 1);
        setInput("");
        setProblem(makeProblem(level)); // a fresh problem: no brute forcing
      }
      return;
    }
    setInput((v) => (v.length >= 9 ? v : v + key));
  };

  const tapTile = (i: number) => {
    if (i === target) {
      buzz(20);
      const next = hits + 1;
      setHits(next);
      if (next >= TILE_COUNT[level]) {
        finishStage();
        return;
      }
      let t = target;
      while (t === target) t = Math.floor(Math.random() * 16);
      setTarget(t);
    } else {
      buzz([90, 40, 90]);
      setHits((h) => Math.max(0, h - 2));
      setMiss(i);
      setTimeout(() => setMiss(null), 260);
    }
  };

  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const mathTotal = MATH_COUNT[level];
  const tileTotal = TILE_COUNT[level];

  return (
    <div className="absolute inset-0 z-[96] flex flex-col bg-black px-5 pb-[max(env(safe-area-inset-bottom),1rem)] pt-[max(env(safe-area-inset-top),1rem)] text-white">
      <div
        className="alarm-glow pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(circle at 50% 18%, rgba(255,95,109,0.32), transparent 60%)" }}
      />

      {needsTap && stage !== "success" ? (
        <button
          type="button"
          onClick={() => {
            setNeedsTap(false);
            void startRinging();
          }}
          className="absolute inset-0 z-10 grid place-items-center bg-black/70 text-[15px] font-semibold"
        >
          ⏰ Tap to start the alarm mission
        </button>
      ) : null}

      <div className="relative text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#ff8a94]">
          {test ? "Test alarm" : "Wake-up alarm"}
        </p>
        <p className="mt-1 text-[64px] font-semibold leading-none tabular-nums">{time}</p>
        <p className="mt-1 text-[11px] text-white/50">
          {stage === "success" ? "Mission complete" : "Finish the mission to stop the alarm"}
        </p>
      </div>

      <div className="relative mt-5 flex min-h-0 flex-1 flex-col">
        {stage === "math" ? (
          <div key={`m-${shake}`} className={shake ? "animate-shake" : ""}>
            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50">
              🧮 Solve {solved + 1} of {mathTotal}
            </p>
            <p className="mt-3 text-center text-[34px] font-semibold tabular-nums">{problem.text} = ?</p>
            <div className="mx-auto mt-3 flex h-14 w-full max-w-[300px] items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] text-[28px] font-semibold tabular-nums">
              {input || <span className="text-white/25">answer</span>}
            </div>
            <div className="mx-auto mt-4 grid w-full max-w-[300px] grid-cols-3 gap-2">
              {KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => press(k)}
                  className={`tap h-14 rounded-2xl text-[22px] font-semibold ${
                    k === "✓" ? "bg-[#ff5f6d] text-white" : "bg-white/10 text-white"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        ) : stage === "tiles" ? (
          <div>
            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.2em] text-white/50">
              🟧 Tap the glowing tile · {hits}/{tileTotal}
            </p>
            <div className="mx-auto mt-2 h-1.5 w-full max-w-[300px] overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#ff5f6d] transition-[width] duration-200" style={{ width: `${(hits / tileTotal) * 100}%` }} />
            </div>
            <div className="mx-auto mt-4 grid w-full max-w-[300px] grid-cols-4 gap-2">
              {Array.from({ length: 16 }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => tapTile(i)}
                  aria-label={i === target ? "Glowing tile" : "Tile"}
                  className={`tap aspect-square rounded-2xl transition-colors duration-100 ${
                    i === target ? "tile-glow bg-[#ffb26b]" : miss === i ? "bg-[#ff5f6d]" : "bg-white/10"
                  }`}
                />
              ))}
            </div>
            <p className="mt-3 text-center text-[10.5px] text-white/40">Wrong tap = −2 progress</p>
          </div>
        ) : (
          <div className="animate-pop flex flex-1 flex-col items-center justify-center text-center">
            <p className="text-[46px]">☀️</p>
            <p className="mt-2 text-[22px] font-semibold">{test ? "Test complete!" : "Good morning, hunter"}</p>
            <p className="mx-auto mt-2 max-w-[280px] text-[13px] leading-snug text-white/65">“{quote}”</p>
            <button
              type="button"
              onClick={onDone}
              className="tap mt-6 rounded-full bg-[#ffb26b] px-7 py-3 text-[13px] font-semibold text-black"
            >
              {test ? "Close" : "Start my day"}
            </button>
          </div>
        )}
      </div>

      {stage !== "success" && canSnooze ? (
        <button
          type="button"
          onClick={() => {
            stopRinging();
            onSnooze();
          }}
          className="tap relative mx-auto mt-3 rounded-full border border-white/15 px-5 py-2.5 text-[12px] font-semibold text-white/70"
        >
          😴 Snooze 5 min (once)
        </button>
      ) : null}
    </div>
  );
}
