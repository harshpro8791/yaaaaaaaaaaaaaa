"use client";

import { useState } from "react";

import { PencilIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { colorOf, currentStreak, totalCheckIns } from "@/lib/habit-utils";
import type { Habit, HabitDraft } from "@/lib/types";

type Props = {
  habits: Habit[];
  today: string;
  onAdd: () => void;
  onEdit: (habit: Habit) => void;
  onDelete: (habit: Habit) => Promise<void> | void;
  onQuickAdd: (draft: HabitDraft) => Promise<void> | void;
  busy: boolean;
};

const PRESETS: HabitDraft[] = [
  { name: "Meditate 5 min", emoji: "🧘", color: "violet", goal: 1 },
  { name: "Drink 2L water", emoji: "💧", color: "sky", goal: 4 },
  { name: "Read 10 pages", emoji: "📖", color: "sun", goal: 1 },
  { name: "Stretch for 5 min", emoji: "🤸", color: "coral", goal: 1 },
  { name: "Journal one line", emoji: "✍️", color: "rose", goal: 1 },
  { name: "Sleep by 11pm", emoji: "🌙", color: "lime", goal: 1 },
];

export default function HabitsView({
  habits,
  today,
  onAdd,
  onEdit,
  onDelete,
  onQuickAdd,
  busy,
}: Props) {
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [quickBusy, setQuickBusy] = useState<string | null>(null);

  const existingNames = new Set(habits.map((habit) => habit.name.toLowerCase()));
  const suggestions = PRESETS.filter((preset) => !existingNames.has(preset.name.toLowerCase()));

  return (
    <div className="animate-rise min-h-full space-y-5 app-bg px-5 pb-6 pt-2 app-tx">
      <header className="flex items-start justify-between gap-3 pt-1">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.22em] app-ac-tx">
            {habits.length} active habit{habits.length === 1 ? "" : "s"}
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold leading-[1.12] tracking-[-0.02em] app-tx">
            Your habits
          </h1>
          <p className="mt-1 text-[12px] app-soft">Keep it small. Keep it repeatable.</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add habit"
          className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full app-ac app-onac"
        >
          <PlusIcon className="h-5 w-5" />
        </button>
      </header>

      {habits.length === 0 ? (
        <div className="rounded-3xl border border-dashed app-line app-card px-5 py-8 text-center">
          <p className="text-2xl">🌱</p>
          <p className="mt-2 text-[14px] font-semibold app-tx">Nothing here yet</p>
          <p className="mt-1 text-[12px] app-soft">Add a habit to start your first streak.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {habits.map((habit) => {
            const color = colorOf(habit.color);
            const streak = currentStreak(habit, today);
            const confirming = confirmId === habit.id;
            return (
              <li
                key={habit.id}
                className="rounded-[22px] border app-line app-card p-3"
                style={{ boxShadow: "0 14px 26px -24px rgba(0,0,0,0.9)" }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-[15px] text-[20px]"
                    style={{ background: color.deep }}
                  >
                    {habit.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold leading-tight app-tx">{habit.name}</p>
                    <p className="mt-0.5 text-[10.5px] app-soft">
                      {habit.goal > 1 ? `${habit.goal}× a day` : "Once a day"} · {totalCheckIns(habit)} check-ins
                      {streak > 0 ? ` · 🔥 ${streak}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onEdit(habit)}
                      aria-label={`Edit ${habit.name}`}
                      className="tap grid h-8 w-8 place-items-center rounded-full border app-line app-card2 app-soft"
                    >
                      <PencilIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmId(confirming ? null : habit.id)}
                      aria-label={`Delete ${habit.name}`}
                      className="tap grid h-8 w-8 place-items-center rounded-full border app-line app-card2 text-[#ff8a4c]"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {confirming ? (
                  <div className="animate-fade mt-2.5 flex items-center justify-between gap-2 rounded-2xl bg-[#ff8a4c]/10 px-3 py-2">
                    <p className="text-[11px] font-medium text-[#ffb26b]">
                      Delete &quot;{habit.name}&quot; and its history?
                    </p>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="tap rounded-full app-card2 px-2.5 py-1 text-[10.5px] font-semibold app-soft"
                      >
                        Keep
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          await onDelete(habit);
                          setConfirmId(null);
                        }}
                        className="tap rounded-full bg-[#ff8a4c] px-2.5 py-1 text-[10.5px] font-semibold app-onac disabled:opacity-60"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <button
        type="button"
        onClick={onAdd}
        className="tap flex w-full items-center justify-center gap-1.5 rounded-[22px] border border-dashed app-line py-3 text-[12.5px] font-semibold app-soft"
      >
        <PlusIcon className="h-4 w-4" /> New habit
      </button>

      {suggestions.length > 0 ? (
        <section aria-label="Suggested habits">
          <h2 className="mb-2.5 text-[14px] font-semibold app-tx">Popular habits</h2>
          <div className="grid grid-cols-2 gap-2">
            {suggestions.slice(0, 6).map((preset) => (
              <button
                key={preset.name}
                type="button"
                disabled={quickBusy !== null}
                onClick={async () => {
                  setQuickBusy(preset.name);
                  await onQuickAdd(preset);
                  setQuickBusy(null);
                }}
                className="tap flex items-center gap-2 rounded-2xl border app-line app-card px-2.5 py-2.5 text-left disabled:opacity-60"
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[15px]"
                  style={{ background: colorOf(preset.color).deep }}
                >
                  {preset.emoji}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[11.5px] font-semibold leading-tight app-tx">
                    {preset.name}
                  </span>
                  <span className="text-[9.5px] app-soft">
                    {quickBusy === preset.name ? "Adding…" : "Tap to add"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-[22px] app-acsoft px-4 py-3.5">
        <p className="text-[11px] leading-snug app-ac-tx">
          <span className="font-semibold">Habit science:</span> a habit sticks when it&apos;s obvious,
          attractive, easy and satisfying. Stack it onto something you already do.
        </p>
      </section>
    </div>
  );
}
