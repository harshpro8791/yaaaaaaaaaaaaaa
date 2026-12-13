"use client";

import { CheckIcon, PlusIcon } from "@/components/icons";
import { addDays, formatLong, parseKey } from "@/lib/dates";
import { colorOf, currentStreak, dayProgress, doneCount, isDone } from "@/lib/habit-utils";
import type { Habit } from "@/lib/types";

type Props = {
  habits: Habit[];
  today: string;
  onToggle: (habit: Habit, day: string) => void;
  onAdd: () => void;
  onManage: () => void;
  pending: number[];
};

const WEEKS = 10;
const ROWS = 7;

/** Build a GitHub-style grid: columns = weeks, rows = weekday (Sun..Sat). */
function buildGrid(today: string): string[] {
  const todayWeekday = parseKey(today).getDay();
  const start = addDays(today, -((WEEKS - 1) * ROWS + todayWeekday));
  const cells: string[] = [];
  for (let i = 0; i < WEEKS * ROWS; i += 1) {
    cells.push(addDays(start, i));
  }
  return cells;
}

export default function HeatmapView({ habits, today, onToggle, onAdd, onManage, pending }: Props) {
  const cells = buildGrid(today);
  const progress = dayProgress(habits, today);

  return (
    <div className="animate-rise min-h-full app-bg px-4 pb-6 pt-2 app-tx">
      <header className="flex items-center justify-between py-2">
        <button
          type="button"
          onClick={onManage}
          aria-label="Manage habits"
          className="tap grid h-10 w-10 place-items-center rounded-full app-card2 app-tx"
        >
          <span className="-mt-1 text-[18px] leading-none tracking-widest">···</span>
        </button>
        <div className="text-center">
          <h1 className="text-[20px] font-semibold tracking-[-0.01em]">Habits</h1>
          <p className="text-[10.5px] app-soft">
            {progress.done}/{progress.total} today · last {WEEKS} weeks
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="tap flex h-10 items-center gap-1.5 rounded-full app-card2 px-3.5 text-[13px] font-semibold app-tx"
        >
          Add <PlusIcon className="h-4 w-4" strokeWidth={2.4} />
        </button>
      </header>

      {habits.length === 0 ? (
        <div className="mt-8 rounded-[26px] border border-dashed app-line px-5 py-10 text-center">
          <p className="text-3xl">🌱</p>
          <p className="mt-2 text-[14px] font-semibold">No habits to map yet</p>
          <p className="mt-1 text-[12px] app-soft">Add one and watch the grid light up.</p>
          <button
            type="button"
            onClick={onAdd}
            className="tap mt-4 rounded-full bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#0b0b0e]"
          >
            Add a habit
          </button>
        </div>
      ) : (
        <div className="mt-2 grid grid-cols-2 gap-3">
          {habits.map((habit, index) => {
            const color = colorOf(habit.color);
            const goal = Math.max(1, habit.goal);
            const done = isDone(habit, today);
            const count = doneCount(habit, today);
            const streak = currentStreak(habit, today);
            const busy = pending.includes(habit.id);

            return (
              <article
                key={habit.id}
                className="dark-panel animate-rise flex flex-col rounded-[22px] p-3 text-white"
                style={{
                  background: color.deep,
                  animationDelay: `${index * 40}ms`,
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.05)",
                }}
              >
                <h2 className="flex items-center gap-1.5 text-[13.5px] font-semibold leading-tight">
                  <span className="text-[14px]">{habit.emoji}</span>
                  <span className="truncate">{habit.name}</span>
                </h2>

                <div
                  className="mt-3 grid gap-[3px]"
                  style={{
                    gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))`,
                    gridAutoFlow: "column",
                  }}
                  aria-label={`${habit.name} — ${WEEKS} week history`}
                >
                  {cells.map((day) => {
                    const future = day > today;
                    const value = habit.logs[day] ?? 0;
                    const ratio = Math.min(1, value / goal);
                    const isToday = day === today;

                    let background = color.dim;
                    let opacity = 1;
                    if (future) {
                      background = "transparent";
                    } else if (ratio >= 1) {
                      background = color.glow;
                    } else if (ratio > 0) {
                      background = color.glow;
                      opacity = 0.35 + ratio * 0.35;
                    }

                    return (
                      <span
                        key={day}
                        title={future ? undefined : `${formatLong(day)} · ${value}/${goal}`}
                        className="aspect-square rounded-[3.5px]"
                        style={{
                          background,
                          opacity,
                          boxShadow:
                            isToday && ratio < 1 ? `inset 0 0 0 1.5px ${color.glow}` : undefined,
                        }}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onToggle(habit, today)}
                  aria-pressed={done}
                  className={`tap mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold disabled:opacity-60 ${
                    done ? "app-tx" : "app-onac"
                  }`}
                  style={{
                    background: done ? "rgba(255,255,255,0.12)" : "var(--ac)",
                  }}
                >
                  {done ? (
                    <>
                      <span className="grid h-[18px] w-[18px] place-items-center rounded-full bg-white text-[#0b0b0e]">
                        <CheckIcon className="h-3 w-3" strokeWidth={3.2} />
                      </span>
                      {streak > 1 ? (
                        <>
                          <span className="text-[11px] font-medium app-soft">×</span>
                          <span>{streak}</span>
                        </>
                      ) : null}
                    </>
                  ) : goal > 1 && count > 0 ? (
                    <>
                      Check-In
                      <span className="text-[11px] font-medium app-onac/60">
                        {count}/{goal}
                      </span>
                    </>
                  ) : (
                    "Check-In"
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}

      <div className="mt-5 flex items-center justify-center gap-4 text-[10px] app-soft">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] app-card2" /> missed
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-white/50" /> partial
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] app-ac" /> done
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] ring-[1.5px] ring-inset ring-white/70" /> today
        </span>
      </div>
    </div>
  );
}
