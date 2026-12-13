import type { XpData } from "@/lib/xp";

export type ArcArtVariant = "neon" | "forge" | "dawn" | "frost" | "storm" | "abyss" | "star";

export type Arc = {
  id: string;
  name: string;
  tagline: string;
  minLevel: number;
  maxLevel: number;
  image?: string;
  art?: ArcArtVariant;
  /** SVG scenery shown if the raster image cannot load (e.g. offline APK). */
  fallbackArt?: ArcArtVariant;
  accent: string;
  reward: string;
};

export const ARCS: Arc[] = [
  {
    id: "trial",
    name: "The Consistency Trial",
    tagline: "Show up until showing up is who you are.",
    minLevel: 1,
    maxLevel: 4,
    image: "/images/arc.jpg",
    fallbackArt: "dawn",
    accent: "#ffc76b",
    reward: "Title: First Step",
  },
  {
    id: "gate",
    name: "Crimson Gate",
    tagline: "Walk into the dungeon of your own excuses.",
    minLevel: 5,
    maxLevel: 8,
    image: "/images/dungeon.jpg",
    fallbackArt: "forge",
    accent: "#ff8a4c",
    reward: "Title: Gate Breaker",
  },
  {
    id: "city",
    name: "Neon Shadow City",
    tagline: "Train in silence while the city sleeps.",
    minLevel: 9,
    maxLevel: 12,
    art: "neon",
    accent: "#f5b94d",
    reward: "Title: Night Runner",
  },
  {
    id: "forge",
    name: "Ember Forge",
    tagline: "Heat, hammer, repeat — forge the new you.",
    minLevel: 13,
    maxLevel: 16,
    art: "forge",
    accent: "#ff9a76",
    reward: "Title: Ember Smith",
  },
  {
    id: "dawn",
    name: "Dawn Ascent",
    tagline: "Climb above the clouds. Become the sunrise.",
    minLevel: 17,
    maxLevel: 20,
    art: "dawn",
    accent: "#ffd23f",
    reward: "Title: Sun Climber",
  },
  {
    id: "frost",
    name: "Frozen Throne",
    tagline: "Cold days forge an unbreakable will.",
    minLevel: 21,
    maxLevel: 30,
    art: "frost",
    accent: "#ffe3a8",
    reward: "Title: Winter Heart",
  },
  {
    id: "storm",
    name: "Storm Citadel",
    tagline: "Stand firm while the whole sky argues.",
    minLevel: 31,
    maxLevel: 45,
    art: "storm",
    accent: "#f5b94d",
    reward: "Title: Storm Caller",
  },
  {
    id: "abyss",
    name: "Abyss Voyage",
    tagline: "Dive past comfort. Bring back proof.",
    minLevel: 46,
    maxLevel: 60,
    art: "abyss",
    accent: "#ff8a4c",
    reward: "Title: Deep Diver",
  },
  {
    id: "star",
    name: "Starfall Requiem",
    tagline: "Every habit a star. Light the whole sky.",
    minLevel: 61,
    maxLevel: 80,
    art: "star",
    accent: "#ffc76b",
    reward: "Title: Star Reader",
  },
  {
    id: "monarch",
    name: "Shadow Monarch",
    tagline: "Arise. The throne was always yours.",
    minLevel: 81,
    maxLevel: 100,
    image: "/images/system-glow.jpg",
    fallbackArt: "star",
    accent: "#ffd23f",
    reward: "Title: Shadow Monarch",
  },
];

export type ArcState = {
  arc: Arc;
  status: "cleared" | "active" | "locked";
  pct: number;
  milestones: Array<{ label: string; done: boolean; detail: string }>;
};

export function arcStates(xp: XpData): ArcState[] {
  return ARCS.map((arc) => {
    const status: ArcState["status"] =
      xp.level > arc.maxLevel ? "cleared" : xp.level >= arc.minLevel ? "active" : "locked";

    const span = arc.maxLevel - arc.minLevel + 1;
    const within = Math.min(span, Math.max(0, xp.level - arc.minLevel + xp.pct / 100));
    const pct = status === "cleared" ? 100 : status === "locked" ? 0 : Math.round((within / span) * 100);

    const checkGoal = arc.maxLevel * 12;
    const focusGoal = arc.maxLevel * 20;
    const streakGoal = Math.min(60, arc.maxLevel * 2);

    return {
      arc,
      status,
      pct,
      milestones: [
        {
          label: `Reach level ${arc.maxLevel}`,
          done: xp.level >= arc.maxLevel,
          detail: `Lv ${Math.min(xp.level, arc.maxLevel)}/${arc.maxLevel}`,
        },
        {
          label: `${checkGoal} total check-ins`,
          done: xp.checkIns >= checkGoal,
          detail: `${Math.min(xp.checkIns, checkGoal)}/${checkGoal}`,
        },
        {
          label: `${focusGoal} focus minutes`,
          done: xp.focusMinutes >= focusGoal,
          detail: `${Math.min(xp.focusMinutes, focusGoal)}/${focusGoal}m`,
        },
        {
          label: `${streakGoal}-day best streak`,
          done: xp.bestStreak >= streakGoal,
          detail: `${Math.min(xp.bestStreak, streakGoal)}/${streakGoal}d`,
        },
      ],
    };
  });
}
