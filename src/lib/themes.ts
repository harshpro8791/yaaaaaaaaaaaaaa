export type Theme = {
  id: string;
  name: string;
  sub: string;
  stops: [string, string, string, string, string];
  premium: boolean;
};

export const THEMES: Theme[] = [
  {
    id: "blue",
    name: "Neon Blue",
    sub: "App icon blue · default",
    stops: ["#c4f5ff", "#86ecff", "#36a0ff", "#2c55ff", "#1b2f8f"],
    premium: false,
  },
  {
    id: "ember",
    name: "Ember",
    sub: "Yellow · orange",
    stops: ["#ffe9c2", "#ffd479", "#ffb26b", "#ff8a4c", "#c9762a"],
    premium: false,
  },
  {
    id: "mono",
    name: "Mono",
    sub: "White · black",
    stops: ["#ffffff", "#e8e8e8", "#f5f5f5", "#c9c9c9", "#8a8a8a"],
    premium: false,
  },
  {
    id: "crimson",
    name: "Crimson",
    sub: "Blood red",
    stops: ["#e8b4b8", "#d98a90", "#c04a52", "#a02030", "#7a0e1c"],
    premium: true,
  },
  {
    id: "sakura",
    name: "Sakura",
    sub: "Blossom pink",
    stops: ["#e8c4d4", "#d9a0bc", "#c06090", "#a03070", "#801858"],
    premium: true,
  },
  {
    id: "emerald",
    name: "Emerald",
    sub: "Jade green",
    stops: ["#b4d8c0", "#80c8a0", "#40a870", "#108850", "#066838"],
    premium: true,
  },
  {
    id: "ocean",
    name: "Ocean",
    sub: "Deep sky blue",
    stops: ["#b4d4e0", "#80b8d0", "#4090b8", "#1070a0", "#065880"],
    premium: true,
  },
  {
    id: "violet",
    name: "Violet",
    sub: "Royal violet",
    stops: ["#c4b4e0", "#a090d0", "#7860c0", "#5830a8", "#401890"],
    premium: true,
  },
  {
    id: "monarch",
    name: "Monarch",
    sub: "Crown gold",
    stops: ["#e8d8a8", "#d0b860", "#b89830", "#987810", "#785808"],
    premium: true,
  },
];

const LEGACY: Record<string, string> = {
  amber: "ember",
  cyan: "ocean",
  rose: "sakura",
  lime: "emerald",
};

export function normalizeAccent(id: string | null | undefined): string {
  if (!id) return "blue";
  if (LEGACY[id]) return LEGACY[id];
  return THEMES.some((t) => t.id === id) ? id : "blue";
}

export function themeById(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
