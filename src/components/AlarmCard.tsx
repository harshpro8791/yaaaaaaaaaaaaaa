"use client";

import { useEffect, useState } from "react";

import { nextRing, untilText, type AlarmConfig } from "@/lib/alarm";
import { HAPTIC, haptic } from "@/lib/haptics";
import { startKeepAlive } from "@/lib/media-session";
import { IS_APK, requestNativeNotifications } from "@/lib/native";

type Props = {
  config: AlarmConfig;
  onChange: (patch: Record<string, string | boolean>) => void;
  onTest: () => void;
};

const LEVEL_HINT: Record<AlarmConfig["level"], string> = {
  normal: "1 problem like 34 × 256 · 12 tile taps",
  hard: "2 problems like 23 × 1234 · 18 tile taps",
  brutal: "3 problems like 47 × 5821 + 316 · 25 tile taps",
};

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`tap rounded-full px-3 py-1.5 text-[11px] font-semibold ${active ? "app-ac app-onac" : "app-card2 app-soft"}`}
    >
      {children}
    </button>
  );
}

/** Wake-up alarm settings shown in the Focus tab. */
export default function AlarmCard({ config, onChange, onTest }: Props) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const next = nextRing(config);
  const set = (patch: Record<string, string | boolean>) => {
    haptic(HAPTIC.tap);
    onChange(patch);
  };

  return (
    <section className="mt-4 rounded-[22px] app-card p-4" aria-label="Wake-up alarm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-semibold">⏰ Wake-up alarm</h2>
          <p className="mt-0.5 text-[10.5px] app-faint">Stops only after a mission — your eyes will be open.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            const enabling = !config.enabled;
            if (enabling) void startKeepAlive(); // keeps the page alive in the background
            if (enabling && IS_APK) void requestNativeNotifications(true); // exact alarm notification
            set({ alarmEnabled: enabling, alarmLastFired: "" });
          }}
          aria-pressed={config.enabled}
          className={`tap relative h-6 w-11 shrink-0 rounded-full transition-colors ${config.enabled ? "app-ac" : "app-card2"}`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${config.enabled ? "left-[22px]" : "left-0.5"}`}
          />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <input
          type="time"
          value={config.time}
          onChange={(e) => {
            if (/^\d{2}:\d{2}$/.test(e.target.value)) set({ alarmTime: e.target.value, alarmLastFired: "" });
          }}
          className="h-14 flex-1 rounded-2xl border app-line app-card2 px-4 text-[28px] font-semibold tabular-nums app-tx outline-none"
          aria-label="Alarm time"
        />
        <div className="text-right">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] app-faint">Rings in</p>
          <p className="text-[16px] font-semibold app-ac-tx tabular-nums">{config.enabled ? untilText(next) : "Off"}</p>
        </div>
      </div>

      <p className="mb-1.5 mt-3.5 text-[10px] font-semibold uppercase tracking-[0.14em] app-faint">Repeat</p>
      <div className="flex flex-wrap gap-1.5">
        {(["once", "daily", "weekdays"] as const).map((r) => (
          <Chip key={r} active={config.repeat === r} onClick={() => set({ alarmRepeat: r })}>
            {r === "once" ? "Once" : r === "daily" ? "Every day" : "Mon–Fri"}
          </Chip>
        ))}
      </div>

      <p className="mb-1.5 mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] app-faint">Mission to stop</p>
      <div className="flex flex-wrap gap-1.5">
        {(["math", "tiles", "mix"] as const).map((m) => (
          <Chip key={m} active={config.mission === m} onClick={() => set({ alarmMission: m })}>
            {m === "math" ? "🧮 Math" : m === "tiles" ? "🟧 Tap tiles" : "🔥 Both"}
          </Chip>
        ))}
      </div>

      <p className="mb-1.5 mt-3 text-[10px] font-semibold uppercase tracking-[0.14em] app-faint">Difficulty</p>
      <div className="flex flex-wrap gap-1.5">
        {(["normal", "hard", "brutal"] as const).map((l) => (
          <Chip key={l} active={config.level === l} onClick={() => set({ alarmLevel: l })}>
            {l === "normal" ? "Normal" : l === "hard" ? "Hard" : "Brutal 💀"}
          </Chip>
        ))}
      </div>
      <p className="mt-1.5 text-[10px] app-faint">{LEVEL_HINT[config.level]}</p>

      <button
        type="button"
        onClick={() => {
          haptic(HAPTIC.toggle);
          onTest();
        }}
        className="tap mt-3.5 w-full rounded-2xl border app-line app-card2 py-2.5 text-[12px] font-semibold"
      >
        🔔 Test alarm & mission now
      </button>
      <p className="mt-2 text-[9.5px] leading-relaxed app-faint">
        {IS_APK
          ? "Rings in the app, and as an alarm notification even when the app is closed (allow notifications)."
          : "Leave habits. open in the background (screen can be off). Installed app / Chrome also gets a push alarm."}
      </p>
    </section>
  );
}
