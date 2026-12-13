export type HabitLogs = Record<string, number>;

export type Habit = {
  id: number;
  name: string;
  emoji: string;
  color: string;
  attr: string;
  goal: number;
  sortOrder: number;
  archived: boolean;
  logs: HabitLogs;
};

export type Penalty = {
  id: number;
  day: string;
  habitId: number | null;
  habitName: string;
  task: string;
  done: boolean;
};

export type AppState = {
  habits: Habit[];
  today: string;
  penalties: Penalty[];
};

export type HabitDraft = {
  name: string;
  emoji: string;
  color: string;
  goal: number;
  attr?: string;
};

export type FocusSession = {
  id: number;
  mode: string;
  seconds: number;
  createdAt: string;
};

export type Note = {
  id: number;
  title: string;
  body: string;
  /** Full photo — only present when a single note is fetched. */
  image: string | null;
  /** Small square preview used in the notebook list. */
  thumb: string | null;
  hasImage: boolean;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Measurement = {
  id: number;
  day: string;
  kind: string;
  value: number;
};

export type Tab = "today" | "grid" | "focus" | "stats" | "habits" | "you";

export type Prefs = {
  mode: string;
  accent: string;
  username: string;
  lockEnabled: boolean;
  lockUser: string | null;
  lockPlan: string | null;
  lockExpires: string | null;
  notifyEnabled: boolean;
  hapticsEnabled: boolean;
  tz: string;
  alarmEnabled: boolean;
  alarmTime: string;
  alarmRepeat: string;
  alarmMission: string;
  alarmLevel: string;
  alarmLastFired: string | null;
};

export type IssuedPass = {
  username: string;
  password: string;
  plan: string;
  planLabel: string;
  expires: string | null;
};
