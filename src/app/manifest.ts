import type { MetadataRoute } from "next";

// Static file → also works inside the offline Android build.
export const dynamic = "force-static";

// Web app manifest — lets the app be installed (PWA) or wrapped as a TWA APK,
// which unlocks real background push notifications on Android.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Habits — Level up your life",
    short_name: "Habits",
    description: "Gamified habit tracker with focus timer, wake-up missions and penalty quests.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
