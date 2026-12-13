// Mentor characters for the top banner. Each character has its own colour
// theme, portrait and a pool of ~50 English quotes. A random quote is drawn
// per character on every page load so repeats stay rare.

import { SYSTEM_QUOTES } from "@/lib/quotes-pool";

export type Mentor = {
  id: string;
  name: string;
  title: string;
  image?: string;
  /** Primary accent — used for the banner tint, dots and name colour. */
  accent: string;
  /** Two-stop banner background, matched to the character's palette. */
  banner?: [string, string];
  /** Procedural avatar look (used when no portrait art exists). */
  gender?: "girl" | "boy";
  face?: number;
  glyph?: string;
  quotes: string[];
};

export const CORE_MENTORS: Mentor[] = [
  {
    id: "rin",
    name: "Rin",
    title: "Your cheer coach",
    image: "/images/char-girl.jpg",
    accent: "#ffb3d1",
    banner: ["#3a1526", "#160b13"],
    quotes: SYSTEM_QUOTES,
  },
  {
    id: "jin",
    name: "Jin",
    title: "Shadow hunter",
    image: "/images/char-jin.jpg",
    accent: "#9aa8ff",
    banner: ["#151a38", "#0b0d1a"],
    quotes: SYSTEM_QUOTES,
  },
  {
    id: "aria",
    name: "Aria",
    title: "Spirit guide",
    image: "/images/char-girl-2.jpg",
    accent: "#8fe3ff",
    banner: ["#0d2530", "#081015"],
    quotes: SYSTEM_QUOTES,
  },
  {
    id: "kai",
    name: "Kai",
    title: "Strategist",
    image: "/images/char-kai.jpg",
    accent: "#8fe8c9",
    banner: ["#0d2620", "#08120f"],
    quotes: SYSTEM_QUOTES,
  },
];

