import type { CapacitorConfig } from "@capacitor/cli";

// Android app shell. The web bundle (out/) is packed inside the APK, so the
// app runs fully offline — no server or URL needed.
const config: CapacitorConfig = {
  appId: "app.habits.levelup",
  appName: "Habits",
  webDir: "out",
  backgroundColor: "#000000",
  android: {
    backgroundColor: "#000000",
    allowMixedContent: false,
  },
  plugins: {
    // Draw edge-to-edge; the web app pads itself with env(safe-area-inset-*).
    SystemBars: {
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
      style: "DARK",
    },
    LocalNotifications: {
      smallIcon: "ic_stat_habits",
      iconColor: "#3d9bff",
    },
  },
};

export default config;
