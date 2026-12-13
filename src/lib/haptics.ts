// Central haptic feedback. Respects the user's haptics preference.

let enabled = true;

export function setHapticsEnabled(value: boolean) {
  enabled = value;
}

export const HAPTIC = {
  tap: 8,
  toggle: 12,
  success: [10, 30, 10, 30, 40] as number[],
  levelUp: [30, 50, 30, 50, 90] as number[],
  error: [40, 60, 40] as number[],
  open: [6, 20, 6] as number[],
};

export function haptic(pattern: number | number[]) {
  if (!enabled) return;
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
