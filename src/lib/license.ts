// Offline ID-passes — verified inside the app, no server needed.
//
//   ID        P-XXXX-XXXX   (P = T Day Trial · H Hunter Pass · M Monarch Pass · A Admin)
//   Password  XXXXX-XXXXX   = HMAC-SHA256(secret, ID), base32
//
// Every ID is random (40 bits) and its password is mathematically tied to it,
// so each user gets a unique pair that the app can check fully offline.

export const LICENSE_HEADER = "x-habits-license";

const ALPHA = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 symbols, no 0/O/1/I

export type LicensePlan = "trial" | "hunter" | "monarch";
export type License = { id: string; plan: LicensePlan; isAdmin: boolean };

const PREFIX: Record<string, { plan: LicensePlan; isAdmin: boolean }> = {
  T: { plan: "trial", isAdmin: false },
  H: { plan: "hunter", isAdmin: false },
  M: { plan: "monarch", isAdmin: false },
  A: { plan: "monarch", isAdmin: true },
};

// ── SHA-256 + HMAC in plain JS (works in any WebView, no secure context) ──

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
  0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
  0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
  0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
  0xc67178f2,
];

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(data: Uint8Array): Uint8Array {
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const total = Math.ceil((data.length + 9) / 64) * 64;
  const m = new Uint8Array(total);
  m.set(data);
  m[data.length] = 0x80;
  const dv = new DataView(m.buffer);
  const bits = data.length * 8;
  dv.setUint32(total - 8, Math.floor(bits / 0x100000000));
  dv.setUint32(total - 4, bits >>> 0);
  const w = new Array<number>(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  h.forEach((v, i) => odv.setUint32(i * 4, v));
  return out;
}

export function hmacSha256(key: Uint8Array, message: Uint8Array): Uint8Array {
  const k = key.length > 64 ? sha256(key) : key;
  const block = new Uint8Array(64);
  block.set(k);
  const inner = new Uint8Array(64 + message.length);
  const outer = new Uint8Array(64 + 32);
  for (let i = 0; i < 64; i += 1) {
    inner[i] = block[i] ^ 0x36;
    outer[i] = block[i] ^ 0x5c;
  }
  inner.set(message, 64);
  outer.set(sha256(inner), 64);
  return sha256(outer);
}

// Signing secret (kept split so it never appears as one literal).
const SA = [135,103,213,118,156,139,147,101,183,53,150,100,32,239,217,136,62,112,163,93,139,29,91,207,28,250,69,38,138,8,151,33];
const SB = [31,126,248,81,155,8,231,94,228,133,202,241,71,240,161,40,67,22,181,255,118,115,181,230,121,113,206,147,45,51,80,58];
const SECRET = Uint8Array.from(SA.map((v, i) => v ^ SB[i] ^ ((i * 29 + 7) & 255)));

const utf8 = (text: string) => new TextEncoder().encode(text);

function base32(bytes: Uint8Array): string {
  let out = "";
  let value = 0;
  let bits = 0;
  for (const byte of bytes) {
    value = ((value << 8) | byte) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += ALPHA[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out;
}

/** "h7kx2qm4p", "H 7KX2 QM4P" … → "H-7KX2-QM4P" (or null if not a valid ID). */
export function canonicalId(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (c.length !== 9 || !PREFIX[c[0]]) return null;
  const body = c.slice(1);
  for (const ch of body) if (!ALPHA.includes(ch)) return null;
  return `${c[0]}-${body.slice(0, 4)}-${body.slice(4)}`;
}

function canonicalPassword(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
  return c.length === 10 ? `${c.slice(0, 5)}-${c.slice(5)}` : null;
}

/** The one valid password for an ID. */
export function passwordFor(id: string): string {
  const mac = hmacSha256(SECRET, utf8(`habits-id-pass:v1:${id}`));
  const code = base32(mac.slice(0, 7)).slice(0, 10);
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

/** Offline check: returns the license if the ID + password pair is genuine. */
export function verifyLicense(idRaw: string, passwordRaw: string): License | null {
  const id = canonicalId(idRaw);
  const password = canonicalPassword(passwordRaw);
  if (!id || !password) return null;
  const expected = passwordFor(id);
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ password.charCodeAt(i);
  if (diff !== 0) return null;
  const meta = PREFIX[id[0]];
  return { id, plan: meta.plan, isAdmin: meta.isAdmin };
}

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(out);
  else for (let i = 0; i < n; i += 1) out[i] = Math.floor(Math.random() * 256);
  return out;
}

/** Create a brand-new unique ID-pass. */
export function generateLicense(plan: LicensePlan, isAdmin = false): { id: string; password: string } {
  const prefix = isAdmin ? "A" : plan === "trial" ? "T" : plan === "hunter" ? "H" : "M";
  let body = "";
  for (const b of randomBytes(8)) body += ALPHA[b & 31];
  const id = `${prefix}-${body.slice(0, 4)}-${body.slice(4)}`;
  return { id, password: passwordFor(id) };
}

export function licenseHeaderValue(id: string, password: string): string {
  return `${id}:${password}`;
}

export function parseLicenseHeader(value: string | null): License | null {
  if (!value) return null;
  const [id, password] = value.split(":");
  return verifyLicense(id ?? "", password ?? "");
}
