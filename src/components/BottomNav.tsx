"use client";

import { useEffect, useState } from "react";

import { ChartIcon, GridIcon, HomeIcon, ListIcon, PlusIcon, TimerIcon, UserIcon } from "@/components/icons";
import { subscribeFocusRunning } from "@/lib/focus-status";
import { soundEngine } from "@/lib/sounds";
import type { Tab } from "@/lib/types";

type Props = {
  active: Tab;
  onChange: (tab: Tab) => void;
  onAdd: () => void;
  dark?: boolean;
};

const ITEMS: Array<{ id: Tab; label: string; Icon: typeof HomeIcon }> = [
  { id: "today", label: "Today", Icon: HomeIcon },
  { id: "grid", label: "Grid", Icon: GridIcon },
  { id: "focus", label: "Focus", Icon: TimerIcon },
  { id: "stats", label: "Player", Icon: ChartIcon },
  { id: "habits", label: "Habits", Icon: ListIcon },
  { id: "you", label: "You", Icon: UserIcon },
];

export default function BottomNav({ active, onChange, onAdd }: Props) {
  const [soundOn, setSoundOn] = useState(false);
  const [timerOn, setTimerOn] = useState(false);

  useEffect(() => soundEngine.subscribe((list) => setSoundOn(list.length > 0)), []);
  useEffect(() => subscribeFocusRunning(setTimerOn), []);

  const focusAlive = soundOn || timerOn;

  return (
    <nav
      aria-label="Main navigation"
      className="relative z-20 shrink-0 border-t app-line app-nav px-1.5 pb-[max(env(safe-area-inset-bottom),0.55rem)] pt-2"
    >
      <div className="grid grid-cols-7 items-center">
        {ITEMS.map(({ id, label, Icon }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={isActive ? "page" : undefined}
              className="tap flex flex-col items-center gap-1 py-1"
            >
              <span
                className={`relative grid h-8 w-10 place-items-center rounded-full ${
                  isActive ? "app-acsoft app-ac-tx" : "app-soft"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.2 : 1.85} />
                {id === "focus" && focusAlive && !isActive ? (
                  <span className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full app-ac" />
                ) : null}
              </span>
              <span
                className={`text-[9px] font-semibold tracking-wide ${
                  isActive ? "app-ac-tx" : "app-soft"
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onAdd}
          aria-label="Add a habit"
          className="tap mx-auto flex flex-col items-center gap-1 py-1"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full app-ac app-onac shadow-[0_10px_20px_-10px_color-mix(in srgb, var(--ac) 70%, transparent)]">
            <PlusIcon className="h-[18px] w-[18px]" strokeWidth={2.4} />
          </span>
          <span className="text-[9px] font-semibold tracking-wide app-soft">Add</span>
        </button>
      </div>
    </nav>
  );
}
