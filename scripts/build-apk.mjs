// Builds the fully-offline web bundle for the Android app → out/
//
//   node scripts/build-apk.mjs && npx cap sync android
//
// Server-only files (*.api.ts: API routes, the push scheduler) are ignored by
// this build; every /api call is answered on the device by src/lib/local-api.ts.
// No database or server is needed.

import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

// Icons/images in public/ may be missing (binary files get lost in zips) -> create them.
execSync("node scripts/make-public-assets.mjs", { stdio: "inherit" });

rmSync("out", { recursive: true, force: true });
execSync("npx next build", {
  stdio: "inherit",
  env: { ...process.env, BUILD_TARGET: "apk", NEXT_PUBLIC_APP_MODE: "apk" },
});
console.log("\n✓ Offline app bundle ready → out/  (next: npx cap sync android)");
