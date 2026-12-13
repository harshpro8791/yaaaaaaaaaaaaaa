import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import type { NextConfig } from "next";

// Server files were renamed to *.api.ts. If the old names are still in a
// repo (e.g. after uploading files on GitHub), stop with a clear message.
function staleServerFiles(): string[] {
  const root = process.cwd();
  const found: string[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name === "route.ts") found.push(full.slice(root.length + 1));
    }
  };
  walk(join(root, "src", "app", "api"));
  if (existsSync(join(root, "src", "instrumentation.ts"))) found.push("src/instrumentation.ts");
  return found;
}

const stale = staleServerFiles();
if (stale.length > 0) {
  throw new Error(
    `Old files found (they were renamed to *.api.ts). Delete these from the repo, then build again:\n  ${stale.join("\n  ")}`,
  );
}

// Two build targets:
//   web (default) → normal app with the API server + PostgreSQL
//   apk           → fully static, offline bundle for the Android app (out/)
//
// The APK target is used with BUILD_TARGET=apk, and automatically on GitHub
// Actions when there is no database — so even a plain `npm run build` there
// produces the offline bundle instead of failing on a missing DATABASE_URL.
// (Force the web build anywhere with BUILD_TARGET=web.)
const target = process.env.BUILD_TARGET;
const isApk =
  target === "apk" || (target !== "web" && process.env.GITHUB_ACTIONS === "true" && !process.env.DATABASE_URL);

// Server-only files are named *.api.ts (route.api.ts, instrumentation.api.ts):
// the web build includes them, the offline APK build simply ignores them.
const WEB_EXTENSIONS = ["api.ts", "tsx", "ts", "jsx", "js"];
const APK_EXTENSIONS = ["tsx", "ts", "jsx", "js"];

const nextConfig: NextConfig = isApk
  ? {
      output: "export",
      distDir: "out", // static export lands here → Capacitor webDir
      pageExtensions: APK_EXTENSIONS,
      images: { unoptimized: true },
      env: { NEXT_PUBLIC_APP_MODE: "apk" },
      // Types are checked by the web build; the export build skips the
      // server-only routes, so stale route types must not block it.
      typescript: { ignoreBuildErrors: true },
    }
  : {
      pageExtensions: WEB_EXTENSIONS,
      // Node-only push library: load it from node_modules at runtime.
      serverExternalPackages: ["web-push"],
    };

export default nextConfig;
