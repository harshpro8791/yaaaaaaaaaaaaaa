// Shared live state of the Focus timer so other surfaces (bottom-nav dot,
// the Dynamic-Island style pill, the media session) can follow it.

export type FocusLive = {
  status: "idle" | "running" | "paused";
  mode: "pomodoro" | "free";
  phaseLabel: string;
  remainingMs: number;
  totalMs: number;
  elapsedMs: number;
  stopwatch: boolean;
};

type Controls = { toggle: () => void; reset: () => void };

const IDLE: FocusLive = {
  status: "idle",
  mode: "pomodoro",
  phaseLabel: "Focus",
  remainingMs: 0,
  totalMs: 0,
  elapsedMs: 0,
  stopwatch: false,
};

let live: FocusLive = IDLE;
const liveListeners = new Set<(state: FocusLive) => void>();
let controls: Controls | null = null;

export function publishFocus(next: FocusLive) {
  live = next;
  liveListeners.forEach((fn) => fn(next));
  setFocusRunning(next.status === "running");
}

export function getFocus(): FocusLive {
  return live;
}

export function subscribeFocus(fn: (state: FocusLive) => void): () => void {
  liveListeners.add(fn);
  return () => {
    liveListeners.delete(fn);
  };
}

export function setFocusControls(next: Controls | null) {
  controls = next;
}

export function focusControls(): Controls | null {
  return controls;
}

// ── Simple running flag (bottom nav live dot) ─────────────────────────
type Listener = (running: boolean) => void;

let running = false;
const listeners = new Set<Listener>();

export function setFocusRunning(value: boolean) {
  if (running === value) return;
  running = value;
  listeners.forEach((fn) => fn(value));
}

export function isFocusRunning(): boolean {
  return running;
}

export function subscribeFocusRunning(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
