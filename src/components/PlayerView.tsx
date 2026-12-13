"use client";

import ArcBackdrop from "@/components/ArcBackdrop";
import Measurements from "@/components/Measurements";
import Notebook from "@/components/Notebook";
import ProgressRing from "@/components/ProgressRing";
import { arcStates } from "@/lib/arcs";
import { computeXp, RANKS } from "@/lib/xp";
import type { FocusSession, Habit, Penalty } from "@/lib/types";

type Props = {
  habits: Habit[];
  today: string;
  sessions: FocusSession[];
  penalties?: Penalty[];
  onToast: (message: string) => void;
};

function formatXp(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(value);
}

export default function PlayerView({ habits, today, sessions, penalties = [], onToast }: Props) {
  const xp = computeXp(habits, sessions, today, penalties);
  const arcs = arcStates(xp);
  const cleared = arcs.filter((a) => a.status === "cleared").length;
  const nextRank = RANKS.find((rank) => rank.minLevel > xp.level) ?? RANKS[RANKS.length - 1];

  return (
    <div className="animate-rise min-h-full app-bg px-5 pb-6 pt-2">
      {/* ── Level card ── */}
      <header className="flex items-center justify-between py-2">
        <div>
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.28em] text-[var(--ac)]/70">
            System · Player
          </p>
          <h1 className="mt-1 text-[20px] font-semibold tracking-[-0.01em] app-tx">
            Level {xp.level}
          </h1>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border app-line app-card2 px-2.5 py-1.5 text-[11px] font-semibold app-soft">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: xp.rank.color }} />
          Rank {xp.rank.code} · {xp.rank.title}
        </div>
      </header>

      <section
        className="relative overflow-hidden rounded-[24px] border app-line app-card"
        aria-label="Player level"
      >
        <div
          className="hero-art"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundImage: "url(/images/system-glow.jpg)",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
        <div className="hero-veil" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />

        <div className="relative flex items-center gap-4 p-4">
          <ProgressRing value={xp.pct} size={104} stroke={9} track="var(--card2)" color="var(--ac)">
            <div className="text-center">
              <p className="text-[8px] font-semibold uppercase tracking-[0.24em] app-soft">Level</p>
              <p className="text-[30px] font-semibold leading-none app-tx tabular-nums">{xp.level}</p>
              <p className="mt-0.5 text-[8.5px] font-semibold text-[var(--ac)]">{xp.pct}%</p>
            </div>
          </ProgressRing>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium app-soft">
              {formatXp(xp.current)} / {formatXp(xp.needed)} XP
            </p>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full app-card2">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${xp.pct}%`,
                  background: "linear-gradient(90deg, var(--ac), var(--ac2))",
                  boxShadow: "0 0 12px color-mix(in srgb, var(--ac) 60%, transparent)",
                }}
              />
            </div>
            <p className="mt-1.5 text-[9.5px] app-soft">
              {formatXp(Math.max(0, xp.needed - xp.current))} XP to Lv {xp.level + 1} · next rank{" "}
              <span style={{ color: nextRank.color }}>
                {nextRank.code} {nextRank.title}
              </span>
            </p>

            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {[
                { label: "Check-ins", value: String(xp.checkIns) },
                { label: "Streak", value: `${xp.bestStreak}d` },
                { label: "Focus", value: `${Math.floor(xp.focusMinutes / 60)}h` },
              ].map((cell) => (
                <div key={cell.label} className="rounded-xl app-card2 px-2 py-1.5">
                  <p className="text-[13px] font-semibold leading-none app-tx tabular-nums">{cell.value}</p>
                  <p className="mt-1 text-[7.5px] font-medium uppercase tracking-[0.12em] app-soft">
                    {cell.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Story arcs ── */}
      <section className="mt-4" aria-label="Story arcs">
        <div className="mb-2.5 flex items-end justify-between">
          <div>
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.26em] app-soft">
              Campaign
            </p>
            <h2 className="text-[15px] font-semibold app-tx">Story arcs</h2>
          </div>
          <span className="rounded-full app-card2 px-2.5 py-1 text-[9.5px] font-semibold app-soft">
            {cleared}/{arcs.length} cleared
          </span>
        </div>

        <div className="space-y-3">
          {arcs.map((state) => {
            const { arc } = state;
            const active = state.status === "active";
            return (
              <article
                key={arc.id}
                className={`dark-panel relative overflow-hidden rounded-[22px] border text-white [contain-intrinsic-size:auto_240px] [content-visibility:auto] ${
                  active ? "app-line" : "app-line"
                }`}
                style={active ? { boxShadow: `0 0 34px -12px ${arc.accent}66` } : undefined}
              >
                <ArcBackdrop arc={arc} />

                <div className="relative p-4 pt-16">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[8.5px] font-semibold uppercase tracking-[0.22em]" style={{ color: arc.accent }}>
                        Arc {arcs.indexOf(state) + 1} · Lv {arc.minLevel}–{arc.maxLevel}
                      </p>
                      <h3 className="mt-0.5 truncate text-[16px] font-semibold app-tx">{arc.name}</h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[8.5px] font-bold uppercase tracking-[0.12em] ${
                        state.status === "cleared"
                          ? "bg-[#7fe3a1] text-[#08240f]"
                          : active
                            ? "text-[#0b0b12]"
                            : "app-card2 app-soft"
                      }`}
                      style={active ? { background: arc.accent } : undefined}
                    >
                      {state.status === "cleared" ? "Cleared" : active ? "Active" : "Locked"}
                    </span>
                  </div>

                  <p className="mt-1 text-[10.5px] leading-snug app-soft">{arc.tagline}</p>

                  <p
                    className="mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.1em]"
                    style={{
                      background: state.status === "locked" ? "rgba(255,255,255,0.08)" : `${arc.accent}22`,
                      color: state.status === "locked" ? "rgba(255,255,255,0.4)" : arc.accent,
                    }}
                  >
                    {state.status === "cleared" ? "🏆" : state.status === "active" ? "🎁" : "🔒"} {arc.reward}
                  </p>

                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full app-card2">
                      <div
                        className="h-full rounded-full transition-[width] duration-700"
                        style={{ width: `${state.pct}%`, background: arc.accent }}
                      />
                    </div>
                    <span className="text-[9.5px] font-semibold app-soft tabular-nums">{state.pct}%</span>
                  </div>

                  {active ? (
                    <ul className="mt-3 space-y-1.5 rounded-2xl bg-black/60 p-3">
                      {state.milestones.map((m) => (
                        <li key={m.label} className="flex items-center gap-2">
                          <span
                            className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-[8px] font-bold"
                            style={{
                              background: m.done ? arc.accent : "rgba(255,255,255,0.12)",
                              color: m.done ? "#0b0b12" : "rgba(255,255,255,0.5)",
                            }}
                          >
                            {m.done ? "✓" : "○"}
                          </span>
                          <span className={`flex-1 text-[10.5px] ${m.done ? "app-soft" : "app-soft"}`}>
                            {m.label}
                          </span>
                          <span className="text-[9px] font-semibold app-soft tabular-nums">{m.detail}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ── Notebook ── */}
      <div className="mt-4">
        <Notebook onToast={onToast} />
      </div>

      {/* ── Measurements ── */}
      <div className="mt-4">
        <Measurements onToast={onToast} />
      </div>

      <p className="mt-4 pb-2 text-center text-[9.5px] app-faint">
        XP is earned from real check-ins, streaks and focus time — no shortcuts ⚡
      </p>
    </div>
  );
}
