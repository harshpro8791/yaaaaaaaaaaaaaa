// Generates Android launcher icons, adaptive icon, splash screens and the
// notification icon from the app's blue "M" mark.  Run: node scripts/android-assets.mjs
// (The generated files are committed, so the GitHub build does not need this.)

import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const RES = "android/app/src/main/res";
const M = "M305 735 V458 L497 645 L692 450 V735";
const A = "M690 240 L834 432 H550 Z";

const defs = `<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#20314f"/><stop offset="0.5" stop-color="#111a30"/><stop offset="1" stop-color="#04060c"/></linearGradient>
  <radialGradient id="halo" cx="0.5" cy="0.56" r="0.42"><stop offset="0" stop-color="#2f6bff" stop-opacity="0.30"/><stop offset="1" stop-color="#2f6bff" stop-opacity="0"/></radialGradient>
  <linearGradient id="mStroke" gradientUnits="userSpaceOnUse" x1="0" y1="400" x2="0" y2="792"><stop offset="0" stop-color="#8aefff"/><stop offset="0.5" stop-color="#36a0ff"/><stop offset="1" stop-color="#2c55ff"/></linearGradient>
  <linearGradient id="aFill" gradientUnits="userSpaceOnUse" x1="0" y1="232" x2="0" y2="446"><stop offset="0" stop-color="#8ff1ff"/><stop offset="1" stop-color="#2d5cff"/></linearGradient>
  <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="22"/></filter>
</defs>`;

const mark = (transform = "") => `<g stroke-linecap="round" stroke-linejoin="round" fill="none" ${transform}>
  <g transform="translate(-58 58)" opacity="0.16"><path d="${M}" stroke="#2f5bff" stroke-width="112"/><path d="${A}" fill="#2f5bff" stroke="#2f5bff" stroke-width="24"/></g>
  <g transform="translate(-29 29)" opacity="0.32"><path d="${M}" stroke="#2f5bff" stroke-width="112"/><path d="${A}" fill="#2f5bff" stroke="#2f5bff" stroke-width="24"/></g>
  <g filter="url(#glow)" opacity="0.8"><path d="${M}" stroke="#3b82ff" stroke-width="128"/><path d="${A}" fill="#3b82ff" stroke="#3b82ff" stroke-width="40"/></g>
  <path d="${M}" stroke="url(#mStroke)" stroke-width="112"/>
  <path d="${A}" fill="url(#aFill)" stroke="url(#aFill)" stroke-width="24"/>
  <path d="M283 712 V436 L478 628 L668 432 V712" stroke="#ffffff" stroke-opacity="0.30" stroke-width="20"/>
  <path d="M690 298 L762 393 H619 Z" fill="#bff4ff" fill-opacity="0.55"/>
</g>`;

const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${defs}${body}</svg>`);
const rounded = svg(`<rect width="1024" height="1024" rx="232" fill="url(#bg)"/><rect width="1024" height="1024" rx="232" fill="url(#halo)"/>${mark()}`);
const round = svg(`<circle cx="512" cy="512" r="512" fill="url(#bg)"/><circle cx="512" cy="512" r="512" fill="url(#halo)"/>${mark('transform="translate(512 545) scale(0.8) translate(-512 -545)"')}`);
// Adaptive foreground: transparent, mark inside the 66/108 safe zone.
const foreground = svg(mark('transform="translate(512 540) scale(0.58) translate(-512 -545)"'));
const notification = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="150 200 740 600"><g stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="${M}" stroke="#fff" stroke-width="112"/><path d="${A}" fill="#fff" stroke="#fff" stroke-width="24"/></g></svg>`);

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

for (const [d, f] of Object.entries(DENSITIES)) {
  const dir = join(RES, `mipmap-${d}`);
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(RES, `drawable-${d}`), { recursive: true });
  await sharp(rounded).resize(Math.round(48 * f), Math.round(48 * f)).png().toFile(join(dir, "ic_launcher.png"));
  await sharp(round).resize(Math.round(48 * f), Math.round(48 * f)).png().toFile(join(dir, "ic_launcher_round.png"));
  await sharp(foreground).resize(Math.round(108 * f), Math.round(108 * f)).png().toFile(join(dir, "ic_launcher_foreground.png"));
  await sharp(notification)
    .resize(Math.round(24 * f), Math.round(24 * f), { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(RES, `drawable-${d}`, "ic_stat_habits.png"))
    .catch(async () => {
      const { mkdirSync } = await import("node:fs");
      mkdirSync(join(RES, `drawable-${d}`), { recursive: true });
      await sharp(notification)
        .resize(Math.round(24 * f), Math.round(24 * f), { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(join(RES, `drawable-${d}`, "ic_stat_habits.png"));
    });
}

// Splash screens (pre-Android-12 fallback): black with the icon centred, same sizes as before.
const iconPng = await sharp(rounded).resize(512, 512).png().toBuffer();

// @drawable/splash is required by styles.xml. Build it ourselves: black
// background + the app icon centred (works even if no splash.png exists).
mkdirSync(join(RES, "drawable-nodpi"), { recursive: true });
writeFileSync(join(RES, "drawable-nodpi", "splash_icon.png"), iconPng);
writeFileSync(
  join(RES, "drawable", "splash.xml"),
  `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item>
        <shape android:shape="rectangle">
            <solid android:color="#000000" />
        </shape>
    </item>
    <item>
        <bitmap android:src="@drawable/splash_icon" android:gravity="center" />
    </item>
</layer-list>
`,
);
// A splash.png from "cap add android" would clash with splash.xml -> remove them.
for (const dir of readdirSync(RES)) rmSync(join(RES, dir, "splash.png"), { force: true });

console.log("✓ Android icons, adaptive icon, splash screens and notification icon generated");
