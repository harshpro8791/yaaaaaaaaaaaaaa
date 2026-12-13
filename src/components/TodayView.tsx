"use client";

import { useEffect, useState } from "react";

import QuoteBar from "@/components/QuoteBar";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "@/components/icons";
import ProgressRing from "@/components/ProgressRing";
import { addDays, dayNumber, formatShort, lastNDays, relativeDayLabel, weekdayNarrow } from "@/lib/dates";
import {
  colorOf,
  currentStreak,
  dayProgress,
  doneCount,
  habitSubtitle,
  isDone,
} from "@/lib/habit-utils";
import type { Habit, Penalty } from "@/lib/types";
import { XP_CHECKIN, XP_PARTIAL } from "@/lib/xp";

type Props = {
  habits: Habit[];
  today: string;
  day: string;
  onSelectDay: (day: string) => void;
  onToggle: (habit: Habit) => void;
  onAdd: () => void;
  onManage: () => void;
  onOpenGrid: () => void;
  penalties?: Penalty[];
  onTogglePenalty?: (penalty: Penalty) => void;
  pending: number[];
};

export default function TodayView({
  habits,
  today,
  day,
  onSelectDay,
  onToggle,
  onAdd,
  onManage,
  onOpenGrid,
  pending,
  penalties = [],
  onTogglePenalty,
}: Props) {
  const [weekEnd, setWeekEnd] = useState(today);

  useEffect(() => {
    setWeekEnd(today);
  }, [today]);

  const days = lastNDays(weekEnd, 7);
  const minDay = addDays(today, -168);
  const selected = dayProgress(habits, day);
  const isToday = day === today;
  const remaining = Math.max(0, selected.total - selected.done);
  const xpEarnedToday = habits.reduce((sum, habit) => {
    const count = doneCount(habit, day);
    const goal = Math.max(1, habit.goal);
    if (count >= goal) return sum + XP_CHECKIN;
    if (count > 0) return sum + XP_PARTIAL;
    return sum;
  }, habits.every((habit) => isDone(habit, day)) && habits.length > 0 ? 30 : 0);

  const headline =
    selected.total === 0
      ? "Let's build your first habit"
      : remaining === 0
        ? "All clear! 🎉"
        : remaining === 1
          ? "Just one habit left"
          : `${remaining} habits left today`;
  const subline =
    selected.total === 0
      ? "Small steps, every single day."
      : remaining === 0
        ? "You showed up for every habit. Rest well."
        : selected.pct >= 50
          ? "You're past halfway. Finish strong."
          : "Start with the easiest one right now.";

  return (
    <div
      className="animate-rise min-h-full px-5 pb-6 pt-2 app-tx"
      style={{ background: "var(--bg)" }}
    >
      {/* Mentor quote bar */}
      <QuoteBar />

      {/* Week strip */}
      <section aria-label="Pick a day" className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.22em] app-soft">
              Today&apos;s quest board
            </p>
            <h1 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em]">
              {formatShort(day)}
            </h1>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous week"
              disabled={days[0] <= minDay}
              onClick={() => {
                const previous = addDays(weekEnd, -7);
                setWeekEnd(previous < minDay ? minDay : previous);
              }}
              className="tap grid h-7 w-7 place-items-center rounded-full border app-line app-card2 app-soft disabled:opacity-35"
            >
              <ChevronLeftIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next week"
              disabled={weekEnd >= today}
              onClick={() => {
                const next = addDays(weekEnd, 7);
                setWeekEnd(next > today ? today : next);
              }}
              className="tap grid h-7 w-7 place-items-center rounded-full border app-line app-card2 app-soft disabled:opacity-35"
            >
              <ChevronRightIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {days.map((dateKey) => {
            const active = dateKey === day;
            const progress = dayProgress(habits, dateKey);
            const future = dateKey > today;
            return (
              <button
                key={dateKey}
                type="button"
                disabled={future}
                onClick={() => onSelectDay(dateKey)}
                aria-pressed={active}
                aria-label={`${formatShort(dateKey)} — ${progress.done} of ${progress.total} done`}
                className={`tap flex flex-col items-center gap-1 rounded-2xl border px-1 pb-2 pt-2.5 ${
                  active
                    ? "app-acbd app-acsoft"
                    : future
                      ? "border-transparent bg-transparent app-faint"
                      : progress.done > 0 && progress.done === progress.total
                        ? "app-acbd app-card2"
                        : "app-line app-card"
                }`}
              >
                <span
                  className={`text-[9px] font-semibold uppercase tracking-[0.1em] ${
                    active ? "app-ac-tx" : "app-soft"
                  }`}
                >
                  {weekdayNarrow(dateKey)}
                </span>
                <span
                  className={`text-[15px] font-semibold leading-none ${
                    future ? "app-faint" : "app-tx"
                  }`}
                >
                  {dayNumber(dateKey)}
                </span>
                <span className="mt-0.5 h-1 w-4 overflow-hidden rounded-full app-card2">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${progress.pct}%`,
                      background: active ? "var(--ac)" : "color-mix(in srgb, var(--ac) 55%, transparent)",
                    }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Hero progress */}
      <section
        className="relative mt-4 overflow-hidden rounded-[26px] border app-line app-card p-4"
        aria-label="Progress"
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

        <div className="relative flex items-center gap-4">
          <ProgressRing value={selected.pct} size={92} stroke={8} track="var(--card2)" color="var(--ac)">
            <div className="text-center">
              <p className="text-[24px] font-semibold leading-none tracking-tight app-tx">
                {selected.done}
                <span className="text-sm font-medium app-soft">/{selected.total}</span>
              </p>
              <p className="mt-1 text-[8.5px] font-semibold uppercase tracking-[0.18em] app-soft">
                {isToday ? "done today" : "done"}
              </p>
            </div>
          </ProgressRing>

          <div className="min-w-0 flex-1">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] app-ac-tx">
              {isToday ? "Today's progress" : relativeDayLabel(day, today)}
            </p>
            <h2 className="mt-1 text-[17px] font-semibold leading-snug app-tx">{headline}</h2>
            <p className="mt-1 text-[11.5px] leading-snug app-soft">{subline}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full app-acsoft px-2 py-1 text-[9.5px] font-semibold app-ac-tx">
              ⚡ +{xpEarnedToday} XP earned {isToday ? "today" : "this day"}
            </p>
          </div>
        </div>

        <div className="relative mt-4 flex items-end justify-between gap-2 rounded-2xl app-card2 px-3 pb-2 pt-3">
          {lastNDays(today, 7).map((dateKey) => {
            const progress = dayProgress(habits, dateKey);
            return (
              <div key={dateKey} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="flex h-10 w-full items-end justify-center">
                  <span
                    className="animate-grow w-[62%] rounded-[4px]"
                    style={{
                      height: `${Math.max(progress.pct, 6)}%`,
                      background:
                        dateKey === today && progress.pct > 0
                          ? "var(--ac)"
                          : progress.pct > 0
                            ? "color-mix(in srgb, var(--ac) 45%, transparent)"
                            : "var(--line)",
                    }}
                  />
                </div>
                <span
                  className={`text-[8.5px] font-semibold uppercase ${
                    dateKey === today ? "app-ac-tx" : "app-soft"
                  }`}
                >
                  {weekdayNarrow(dateKey)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Penalty quests: habits missed yesterday become extra tasks today */}
      {(() => {
        const todays = penalties.filter((p) => p.day === today);
        const expired = penalties.filter((p) => p.day < today && !p.done).length;
        if (todays.length === 0 && expired === 0) return null;
        const left = todays.filter((p) => !p.done).length;
        return (
          <section
            aria-label="Penalty quests"
            className="mt-4 rounded-[22px] border border-[#ff5f6d]/35 p-3.5"
            style={{ background: "rgba(255,95,109,0.07)" }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-[#ff6b5b]">⚠ Penalty quests</p>
                <p className="mt-0.5 text-[10.5px] app-soft">
                  {todays.length > 0
                    ? left > 0
                      ? `${left} left · clear them for +5 XP each, skip = −20 XP`
                      : "All penalties cleared. Respect. 🗡"
                    : "No penalties today."}
                </p>
              </div>
              {expired > 0 ? (
                <span className="rounded-full bg-[#ff5f6d]/15 px-2 py-1 text-[9px] font-bold text-[#ff6b5b]">
                  −{expired * 20} XP lost
                </span>
              ) : null}
            </div>
            {todays.length > 0 ? (
              <ul className="mt-2.5 space-y-2">
                {todays.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => onTogglePenalty?.(p)}
                      aria-pressed={p.done}
                      className="tap flex w-full items-center gap-3 rounded-2xl app-card px-3 py-2.5 text-left"
                    >
                      <span
                        className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 text-[12px] font-bold"
                        style={{
                          borderColor: p.done ? "#ff6b5b" : "rgba(255,107,91,0.5)",
                          background: p.done ? "#ff6b5b" : "transparent",
                          color: "#fff",
                        }}
                      >
                        {p.done ? "✓" : ""}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-[13px] font-semibold ${p.done ? "app-faint line-through" : "app-tx"}`}>
                          {p.task}
                        </span>
                        <span className="block truncate text-[10px] app-faint">Missed “{p.habitName}” yesterday</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        );
      })()}

      {/* Habit list */}
      <section aria-label="Habits" className="mt-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold app-tx">
            {isToday ? "Today's habits" : relativeDayLabel(day, today)}
            <span className="ml-1.5 text-[12px] font-medium app-soft">
              ({habits.length})
            </span>
          </h2>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenGrid}
              className="tap flex items-center gap-1 rounded-full app-card2 px-2.5 py-1 text-[10.5px] font-semibold app-soft"
            >
              <span className="grid grid-cols-3 gap-[1.5px]">
                {[1, 0.4, 1, 0.4, 1, 1, 1, 0.4, 1].map((o, i) => (
                  <span
                    key={i}
                    className="h-[3px] w-[3px] rounded-[1px] app-ac"
                    style={{ opacity: o }}
                  />
                ))}
              </span>
              Grid
            </button>
            <button
              type="button"
              onClick={onManage}
              className="tap text-[11.5px] font-semibold app-soft underline decoration-[var(--line)] decoration-2 underline-offset-4"
            >
              Manage
            </button>
          </div>
        </div>

        {habits.length === 0 ? (
          <div className="rounded-3xl border border-dashed app-line app-card px-5 py-8 text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl app-card2 text-2xl">
              🌱
            </div>
            <p className="text-[14px] font-semibold app-tx">No habits yet</p>
            <p className="mx-auto mt-1 max-w-[240px] text-[12px] leading-snug app-soft">
              Pick one small thing you can do daily. That&apos;s how streaks begin.
            </p>
            <button
              type="button"
              onClick={onAdd}
              className="tap mt-4 inline-flex items-center gap-1.5 rounded-full app-ac px-4 py-2.5 text-[12.5px] font-semibold app-onac"
            >
              <PlusIcon className="h-4 w-4" /> Add your first habit
            </button>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {habits.map((habit) => {
              const done = isDone(habit, day);
              const count = doneCount(habit, day);
              const color = colorOf(habit.color);
              const inFlight = pending.includes(habit.id);
              const streak = currentStreak(habit, today);
              const goal = Math.max(1, habit.goal);

              return (
                <li key={habit.id}>
                  <button
                    type="button"
                    onClick={() => onToggle(habit)}
                    disabled={inFlight}
                    aria-pressed={done}
                    className={`tap flex w-full items-center gap-3 rounded-[22px] border p-3 text-left ${
                      done
                        ? "app-acbd app-ac/[0.09]"
                        : "app-line app-card"
                    } ${inFlight ? "opacity-65" : ""}`}
                  >
                    <span
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-[15px] text-[21px]"
                      style={{ background: color.deep }}
                    >
                      {habit.emoji}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[14.5px] font-semibold leading-tight ${
                          done ? "app-soft" : "app-tx"
                        }`}
                      >
                        {habit.name}
                      </span>
                      <span className="mt-1 flex items-center gap-1.5 text-[11px] font-medium app-soft">
                        {streak > 0 && !done ? (
                          <span className="flex items-center gap-0.5 rounded-full app-acsoft px-1.5 py-0.5 text-[10px] font-semibold app-ac-tx">
                            🔥 {streak}
                          </span>
                        ) : null}
                        <span className="truncate">{habitSubtitle(habit, day, today)}</span>
                      </span>
                    </span>

                    <span
                      className="animate-pop grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-bold"
                      style={{
                        background: done ? "var(--ac)" : count > 0 ? color.dim : "transparent",
                        border: done ? "1.5px solid var(--ac)" : `1.5px solid ${color.hex}`,
                        color: done ? "var(--onac)" : color.hex,
                      }}
                    >
                      {done ? (
                        <CheckIcon className="h-4 w-4" strokeWidth={2.6} />
                      ) : goal > 1 && count > 0 ? (
                        `${count}/${goal}`
                      ) : (
                        <PlusIcon className="h-4 w-4 opacity-80" />
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <button
          type="button"
          onClick={onAdd}
          className="tap mt-3 flex w-full items-center justify-center gap-1.5 rounded-[22px] border border-dashed app-line py-3 text-[12.5px] font-semibold app-soft"
        >
          <PlusIcon className="h-4 w-4" /> Add another habit
        </button>
      </section>

      <p className="pb-2 pt-1 text-center text-[10.5px] app-faint">
        Tap a habit to check in · tap again to undo
      </p>
    </div>
  );
}
