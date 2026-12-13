// Creates the web/PWA icons and a few images that live in public/ — ONLY the
// ones that are missing, so real artwork you add later is never overwritten.
//   node scripts/make-public-assets.mjs
// (Binary files often get dropped when a project is zipped / uploaded, so the
// build calls this automatically.)

import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const PUBLIC = "public";
mkdirSync(join(PUBLIC, "icons"), { recursive: true });
mkdirSync(join(PUBLIC, "images"), { recursive: true });

// ---- the blue "M" logo (same artwork as the Android launcher icon) ----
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

// Maskable icon: full-bleed background, mark kept inside the safe zone.
const maskable = svg(`<rect width="1024" height="1024" fill="url(#bg)"/><rect width="1024" height="1024" fill="url(#halo)"/>${mark('transform="translate(512 548) scale(0.7) translate(-512 -545)"')}`);

let made = 0;
const make = async (file, build) => {
  if (existsSync(file)) return;
  await build(file);
  made++;
  console.log("  + " + file);
};

await make(join(PUBLIC, "icons", "icon-192.png"), (f) => sharp(rounded).resize(192, 192).png().toFile(f));
await make(join(PUBLIC, "icons", "icon-512.png"), (f) => sharp(rounded).resize(512, 512).png().toFile(f));
await make(join(PUBLIC, "icons", "icon-maskable-512.png"), (f) => sharp(maskable).resize(512, 512).png().toFile(f));
await make(join(PUBLIC, "icons", "apple-touch-icon.png"), (f) => sharp(maskable).resize(180, 180).png().toFile(f));

// ---- soft blue glow used behind the Today hero card ----
await make(join(PUBLIC, "images", "system-glow.jpg"), (f) =>
  sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="720" viewBox="0 0 1080 720">
  <defs>
    <radialGradient id="g1" cx="0.78" cy="0.15" r="0.75"><stop offset="0" stop-color="#2f6bff" stop-opacity="0.55"/><stop offset="1" stop-color="#2f6bff" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2" cx="0.1" cy="0.95" r="0.7"><stop offset="0" stop-color="#7a4bff" stop-opacity="0.35"/><stop offset="1" stop-color="#7a4bff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1080" height="720" fill="#05070d"/><rect width="1080" height="720" fill="url(#g1)"/><rect width="1080" height="720" fill="url(#g2)"/>
</svg>`),
  )
    .jpeg({ quality: 88 })
    .toFile(f),
);

// ---- placeholder mentor avatars (replace with real art any time) ----
const MENTORS = [
  ["char-girl.jpg", "R", "#ffb3d1", "#3a1526", "#160b13"],
  ["char-jin.jpg", "J", "#9aa8ff", "#151a38", "#0b0d1a"],
  ["char-girl-2.jpg", "A", "#8fe3ff", "#0d2530", "#081015"],
  ["char-kai.jpg", "K", "#8fe8c9", "#0d2620", "#08120f"],
];
for (const [name, letter, accent, c1, c2] of MENTORS) {
  await make(join(PUBLIC, "images", name), (f) =>
    sharp(
      Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#b)"/>
  <circle cx="256" cy="256" r="150" fill="none" stroke="${accent}" stroke-opacity="0.55" stroke-width="6"/>
  <text x="256" y="318" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="190" font-weight="700" fill="${accent}">${letter}</text>
</svg>`),
    )
      .jpeg({ quality: 88 })
      .toFile(f),
  );
}

console.log(made ? "✓ Created " + made + " missing public asset(s)" : "✓ public assets already present");
