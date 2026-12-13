"use client";

import { useEffect, useState } from "react";

import { CheckIcon, CloseIcon } from "@/components/icons";
import { colorOf, EMOJI_CHOICES, HABIT_COLORS } from "@/lib/habit-utils";
import type { Habit, HabitDraft } from "@/lib/types";
import { ATTRS, isAttr } from "@/lib/xp";

type Props = {
  habit: Habit | null;
  saving: boolean;
  onClose: () => void;
  onSave: (draft: HabitDraft) => Promise<void> | void;
};

const QUICK_FILLS: Array<HabitDraft & { label: string }> = [
  { label: "💧 Water", name: "Drink 2L water", emoji: "💧", color: "sky", goal: 4, attr: "physical" },
  { label: "🌿 Walk", name: "Morning walk", emoji: "🌿", color: "lime", goal: 1, attr: "physical" },
  { label: "📖 Read", name: "Read 10 pages", emoji: "📖", color: "sun", goal: 1, attr: "intel" },
  { label: "🧘 Meditate", name: "Meditate 5 min", emoji: "🧘", color: "violet", goal: 1, attr: "psyche" },
];

export default function HabitSheet({ habit, saving, onClose, onSave }: Props) {
  const [name, setName] = useState(habit?.name ?? "");
  const [emoji, setEmoji] = useState(habit?.emoji ?? "✨");
  const [color, setColor] = useState(habit?.color ?? "lime");
  const [goal, setGoal] = useState(habit?.goal ?? 1);
  const [attr, setAttr] = useState<string>(habit?.attr ?? "core");

  const editing = Boolean(habit);
  const valid = name.trim().length > 0 && name.trim().length <= 60;
  const active = colorOf(color);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="animate-fade absolute inset-0 bg-black/75"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? "Edit habit" : "New habit"}
        className="animate-sheet no-scrollbar relative max-h-[92%] w-full overflow-y-auto overscroll-contain rounded-t-[30px] border-t app-line app-sheet px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-2.5 app-tx shadow-[0_-24px_60px_-20px_rgba(0,0,0,0.9)]"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] app-ac-tx">
              {editing ? "Fine-tune it" : "New habit"}
            </p>
            <h2 className="mt-1 text-[22px] font-semibold leading-tight tracking-[-0.02em] app-tx">
              {editing ? "Edit habit" : "What will you repeat?"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sheet"
            className="tap grid h-8 w-8 shrink-0 place-items-center rounded-full border app-line app-card2 app-soft"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <form
          className="mt-4 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid || saving) return;
            void onSave({
              name: name.trim(),
              emoji,
              color,
              goal,
              attr: isAttr(attr) ? attr : "core",
            });
          }}
        >
          <div className="flex items-center gap-3 rounded-[20px] border app-line app-card p-2.5">
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-[15px] text-[24px]"
              style={{ background: active.deep }}
            >
              {emoji}
            </span>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="habit-name"
                className="block text-[9.5px] font-semibold uppercase tracking-[0.14em] app-soft"
              >
                Habit name
              </label>
              <input
                id="habit-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                autoComplete="off"
                placeholder="e.g. Walk after lunch"
                className="mt-0.5 w-full bg-transparent text-[14px] font-semibold app-tx outline-none placeholder:font-normal placeholder:app-faint"
              />
            </div>
            <span className="shrink-0 pr-1 text-[10px] tabular-nums app-soft">
              {name.trim().length}/60
            </span>
          </div>

          {!editing ? (
            <div className="flex flex-wrap gap-1.5">
              {QUICK_FILLS.map((fill) => (
                <button
                  key={fill.label}
                  type="button"
                  onClick={() => {
                    setName(fill.name);
                    setEmoji(fill.emoji);
                    setColor(fill.color);
                    setGoal(fill.goal);
                    setAttr(fill.attr ?? "core");
                  }}
                  className="tap rounded-full border app-line app-card2 px-2.5 py-1.5 text-[11px] font-medium app-soft"
                >
                  {fill.label}
                </button>
              ))}
            </div>
          ) : null}

          <section>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] app-soft">
                Trains your stat
              </p>
              <p className="text-[9.5px] app-faint">feeds your radar</p>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ATTRS.map((option) => {
                const selected = attr === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setAttr(option.id)}
                    aria-pressed={selected}
                    className={`tap rounded-2xl border px-2 py-2 text-left ${
                      selected ? "app-acbd app-acsoft" : "app-line app-card"
                    }`}
                  >
                    <span className="block text-[14px] leading-none">{option.icon}</span>
                    <span className="mt-1 block text-[10.5px] font-semibold leading-tight app-tx">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-[8.5px] leading-tight app-soft">{option.hint}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] app-soft">Pick an icon</p>
            <div className="grid grid-cols-8 gap-1.5">
              {EMOJI_CHOICES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => setEmoji(choice)}
                  aria-pressed={emoji === choice}
                  className={`tap grid aspect-square place-items-center rounded-xl border text-[18px] ${
                    emoji === choice
                      ? "app-acbd app-acsoft ring-1 ring-[var(--ac)]/40"
                      : "app-line app-card"
                  }`}
                >
                  {choice}
                </button>
              ))}
            </div>
          </section>

          <section>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] app-soft">Card colour</p>
            <div className="flex items-center gap-2.5">
              {HABIT_COLORS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setColor(option.id)}
                  aria-label={option.label}
                  aria-pressed={color === option.id}
                  className={`tap grid h-9 w-9 place-items-center rounded-full ${
                    color === option.id ? "ring-2 ring-[var(--ac)] ring-offset-2 ring-offset-[var(--sheet)]" : ""
                  }`}
                  style={{ background: option.hex }}
                >
                  {color === option.id ? <CheckIcon className="h-4 w-4 text-black/70" strokeWidth={2.8} /> : null}
                </button>
              ))}
            </div>
          </section>

          <section className="flex items-center justify-between gap-3 rounded-[20px] border app-line app-card px-3.5 py-3">
            <div>
              <p className="text-[12.5px] font-semibold app-tx">Times per day</p>
              <p className="mt-0.5 text-[10.5px] leading-snug app-soft">
                {goal === 1 ? "Once a day is a great start" : `${goal} check-ins to complete`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease goal"
                onClick={() => setGoal((value) => Math.max(1, value - 1))}
                disabled={goal <= 1}
                className="tap grid h-8 w-8 place-items-center rounded-full border app-line app-card2 text-[16px] font-semibold app-tx disabled:opacity-40"
              >
                −
              </button>
              <span className="w-6 text-center text-[16px] font-semibold tabular-nums app-tx">{goal}</span>
              <button
                type="button"
                aria-label="Increase goal"
                onClick={() => setGoal((value) => Math.min(12, value + 1))}
                disabled={goal >= 12}
                className="tap grid h-8 w-8 place-items-center rounded-full app-ac text-[16px] font-semibold app-onac disabled:opacity-40"
              >
                +
              </button>
            </div>
          </section>

          <div className="flex items-center gap-2 pb-1">
            <button
              type="button"
              onClick={onClose}
              className="tap rounded-full border app-line app-card2 px-4 py-3 text-[12.5px] font-semibold app-soft"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!valid || saving}
              className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full app-ac py-3 text-[13px] font-semibold app-onac disabled:opacity-50"
            >
              {saving ? "Saving…" : editing ? "Save changes" : "Create habit · +12 XP/day"}
              {!saving ? <CheckIcon className="h-4 w-4" strokeWidth={2.6} /> : null}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
