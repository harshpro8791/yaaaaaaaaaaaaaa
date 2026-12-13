import type { Prefs } from "@/lib/types";

/** Out-of-the-box settings for a new account (Neon Blue, dark). */
export function defaultPrefs(username: string): Prefs {
  let tz = "UTC";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    /* ignore */
  }
  return {
    mode: "dark",
    accent: "blue",
    username,
    lockEnabled: false,
    lockUser: null,
    lockPlan: null,
    lockExpires: null,
    notifyEnabled: false,
    hapticsEnabled: true,
    tz,
    alarmEnabled: false,
    alarmTime: "06:30",
    alarmRepeat: "daily",
    alarmMission: "mix",
    alarmLevel: "hard",
    alarmLastFired: null,
  };
}
