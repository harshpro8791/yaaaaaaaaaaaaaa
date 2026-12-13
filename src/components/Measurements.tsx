"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { CloseIcon } from "@/components/icons";
import Overlay from "@/components/Overlay";
import { addDays, formatShort, todayKey } from "@/lib/dates";
import type { Measurement } from "@/lib/types";

type Props = {
  onToast: (message: string) => void;
};

type MetricDef = {
  kind: string;
  label: string;
  unit: string;
  icon: string;
  accent: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
  lowerIsBetter?: boolean;
};

const METRICS: MetricDef[] = [
  { kind: "weight", label: "Weight", unit: "kg", icon: "⚖️", accent: "#8fe3ff", min: 20, max: 300, step: 0.5, decimals: 1, lowerIsBetter: true },
  { kind: "sleep", label: "Sleep", unit: "h", icon: "😴", accent: "#c9a0ff", min: 0, max: 24, step: 0.5, decimals: 1 },
  { kind: "water", label: "Water", unit: "L", icon: "💧", accent: "#6dc2ff", min: 0, max: 15, step: 0.25, decimals: 2 },
  { kind: "mood", label: "Mood", unit: "/5", icon: "🌈", accent: "#ffb3d1", min: 1, max: 5, step: 1, decimals: 0 },
  { kind: "energy", label: "Energy", unit: "/5", icon: "⚡", accent: "var(--ac2)", min: 1, max: 5, step: 1, decimals: 0 },
];

function Sparkline({ values, accent }: { values: number[]; accent: string }) {
  if (values.length < 2) {
    return <div className="h-8 w-full rounded app-card" />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const W = 100;
  const H = 30;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W;
    const y = H - 4 - ((v - min) / span) * (H - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const last = pts[pts.length - 1].split(",");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-8 w-full">
      <polyline
        points={`0,${H} ${pts.join(" ")} ${W},${H}`}
        fill={accent}
        opacity="0.14"
        stroke="none"
      />
      <polyline points={pts.join(" ")} fill="none" stroke={accent} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="2.4" fill={accent} />
    </svg>
  );
}

export default function Measurements({ onToast }: Props) {
  const [rows, setRows] = useState<Measurement[]>([]);
  const [logging, setLogging] = useState<MetricDef | null>(null);
  const [value, setValue] = useState(0);
  const [day, setDay] = useState(todayKey());
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetch("/api/measurements", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { measurements?: Measurement[] } | null) => {
        if (data?.measurements) setRows(data.measurements);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const byKind = useMemo(() => {
    const map = new Map<string, Measurement[]>();
    for (const row of rows) {
      const list = map.get(row.kind) ?? [];
      list.push(row);
      map.set(row.kind, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.day.localeCompare(b.day));
    return map;
  }, [rows]);

  const openLog = (metric: MetricDef) => {
    const list = byKind.get(metric.kind) ?? [];
    const latest = list[list.length - 1];
    setValue(latest ? latest.value : metric.kind === "weight" ? 65 : metric.kind === "sleep" ? 7 : metric.kind === "water" ? 2 : 3);
    setDay(todayKey());
    setLogging(metric);
  };

  const save = async () => {
    if (!logging || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: logging.kind, value, day }),
      });
      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "save failed");
      }
      load();
      onToast(`${logging.icon} ${logging.label} logged`);
      setLogging(null);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not save measurement.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Advanced tracker">
      <div className="mb-2.5 flex items-end justify-between">
        <div>
          <p className="text-[8.5px] font-semibold uppercase tracking-[0.26em] app-soft">
            Advanced tracker
          </p>
          <h3 className="text-[15px] font-semibold app-tx">Body & mind metrics</h3>
        </div>
        <p className="text-[9px] app-faint">{rows.length} logs</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {METRICS.map((metric) => {
          const list = byKind.get(metric.kind) ?? [];
          const latest = list[list.length - 1];
          const prev = list[list.length - 2];
          const delta = latest && prev ? latest.value - prev.value : null;
          const good =
            delta === null ? null : metric.lowerIsBetter ? delta <= 0 : delta >= 0;
          return (
            <button
              key={metric.kind}
              type="button"
              onClick={() => openLog(metric)}
              className="tap rounded-[18px] border app-line app-card p-3 text-left"
              style={{ boxShadow: `inset 0 1px 0 ${metric.accent}22` }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px]">{metric.icon}</span>
                <span className="text-[8.5px] font-semibold uppercase tracking-[0.14em] app-soft">
                  {metric.label}
                </span>
              </div>
              <p className="mt-1.5 text-[20px] font-semibold leading-none app-tx tabular-nums">
                {latest ? latest.value.toFixed(metric.decimals) : "—"}
                <span className="ml-1 text-[10px] font-medium app-soft">{metric.unit}</span>
              </p>
              <div className="mt-1 flex h-4 items-center">
                {delta !== null && delta !== 0 ? (
                  <span
                    className="rounded-full px-1.5 py-0.5 text-[8.5px] font-bold tabular-nums"
                    style={{
                      background: good ? "rgba(127,227,161,0.14)" : "rgba(255,95,109,0.14)",
                      color: good ? "#7fe3a1" : "#ff8a94",
                    }}
                  >
                    {delta > 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(metric.decimals)}
                  </span>
                ) : (
                  <span className="text-[8.5px] app-faint">
                    {latest ? `last ${formatShort(latest.day)}` : "tap to log"}
                  </span>
                )}
              </div>
              <div className="mt-1.5">
                <Sparkline values={list.slice(-14).map((r) => r.value)} accent={metric.accent} />
              </div>
            </button>
          );
        })}

        <div className="flex flex-col justify-center rounded-[18px] border border-dashed app-line p-3 text-center">
          <p className="text-[10.5px] font-semibold app-soft">Log daily</p>
          <p className="mt-1 text-[9px] leading-snug app-faint">
            Trends appear after 2 logs. Tap any metric to record today.
          </p>
        </div>
      </div>

      {/* Log sheet */}
      {logging ? (
        <Overlay>
        <div className="absolute inset-0 z-[70] flex flex-col justify-end bg-black/85">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setLogging(null)}
            className="absolute inset-0"
          />
          <div className="animate-sheet relative rounded-t-[26px] border-t app-line app-sheet px-5 pb-[max(env(safe-area-inset-bottom),1.1rem)] pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.24em] app-soft">
                  Log measurement
                </p>
                <h4 className="mt-0.5 text-[17px] font-semibold app-tx">
                  {logging.icon} {logging.label}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setLogging(null)}
                aria-label="Close"
                className="tap grid h-8 w-8 place-items-center rounded-full app-card2 app-tx"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Decrease"
                onClick={() => setValue((v) => Math.max(logging.min, Math.round((v - logging.step) * 100) / 100))}
                className="tap grid h-11 w-11 place-items-center rounded-full app-card2 text-[20px] font-semibold app-tx"
              >
                −
              </button>
              <div className="text-center">
                <input
                  type="number"
                  inputMode="decimal"
                  value={value}
                  min={logging.min}
                  max={logging.max}
                  step={logging.step}
                  onChange={(e) => setValue(Number(e.target.value))}
                  className="w-28 bg-transparent text-center text-[34px] font-semibold app-tx outline-none tabular-nums"
                  style={{ color: logging.accent }}
                />
                <p className="text-[10px] font-medium app-soft">{logging.unit}</p>
              </div>
              <button
                type="button"
                aria-label="Increase"
                onClick={() => setValue((v) => Math.min(logging.max, Math.round((v + logging.step) * 100) / 100))}
                className="tap grid h-11 w-11 place-items-center rounded-full app-card2 text-[20px] font-semibold app-tx"
              >
                +
              </button>
            </div>

            <div className="mt-4 flex items-center justify-center gap-1.5">
              {[0, 1, 2].map((offset) => {
                const key = addDays(todayKey(), -offset);
                const active = day === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDay(key)}
                    className={`tap rounded-full px-3 py-1.5 text-[10.5px] font-semibold ${
                      active ? "text-[#0b0b12]" : "app-card2 app-soft"
                    }`}
                    style={active ? { background: logging.accent } : undefined}
                  >
                    {offset === 0 ? "Today" : offset === 1 ? "Yesterday" : formatShort(key)}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              className="tap mt-4 w-full rounded-full py-3 text-[13px] font-semibold text-[#0b0b12] disabled:opacity-60"
              style={{ background: logging.accent }}
            >
              {busy ? "Saving…" : "Save measurement"}
            </button>
          </div>
        </div>
        </Overlay>
      ) : null}
    </section>
  );
}
