import { desc, eq } from "drizzle-orm";
import { headers } from "next/headers";

import { db } from "@/db";
import { users } from "@/db/schema";
import { canonicalId, LICENSE_HEADER, parseLicenseHeader, type LicensePlan } from "@/lib/license";
import { planOf, type Account } from "@/lib/plans";

// The app verifies ID-passes offline. The server re-checks the same
// signature on every request (sent in a header — no cookies, so it works in
// every WebView/APK), keeps each pass's data separate, and enforces expiry /
// revocation whenever the device is online.

export type SessionUser = typeof users.$inferSelect;

export function userExpired(user: SessionUser): boolean {
  return user.expiresAt !== null && user.expiresAt.getTime() <= Date.now();
}

export function toAccount(user: SessionUser): Account {
  const plan = planOf(user.plan);
  return {
    username: user.username,
    plan: plan.id,
    planLabel: plan.label,
    isAdmin: user.isAdmin,
    activatedAt: user.activatedAt ? user.activatedAt.toISOString() : null,
    expiresAt: user.expiresAt ? user.expiresAt.toISOString() : null,
  };
}

function expiryFrom(plan: LicensePlan, start: Date): Date | null {
  const days = planOf(plan).days;
  return days === null ? null : new Date(start.getTime() + days * 86_400_000);
}

export type LicenseResolution =
  | { user: SessionUser }
  | { reason: "missing" | "invalid" | "expired" | "revoked" };

/** Resolve the account behind this request's ID-pass (auto-created on first use). */
export async function resolveLicenseUser(): Promise<LicenseResolution> {
  const store = await headers();
  const raw = store.get(LICENSE_HEADER);
  if (!raw) return { reason: "missing" };
  const license = parseLicenseHeader(raw);
  if (!license) return { reason: "invalid" };

  let [user] = await db.select().from(users).where(eq(users.username, license.id)).limit(1);
  if (!user) {
    const now = new Date();
    const [created] = await db
      .insert(users)
      .values({
        username: license.id,
        passHash: "offline-license",
        plan: license.plan,
        isAdmin: license.isAdmin,
        activatedAt: now,
        expiresAt: expiryFrom(license.plan, now),
      })
      .onConflictDoNothing()
      .returning();
    user = created ?? (await db.select().from(users).where(eq(users.username, license.id)).limit(1))[0];
  } else if (!user.activatedAt) {
    // Registered by the admin but used for the first time now → start the clock.
    const now = new Date();
    [user] = await db
      .update(users)
      .set({ activatedAt: now, expiresAt: expiryFrom(license.plan, now), plan: license.plan, isAdmin: license.isAdmin })
      .where(eq(users.id, user.id))
      .returning();
  }

  if (!user) return { reason: "invalid" };
  if (user.disabled) return { reason: "revoked" };
  if (userExpired(user)) return { reason: "expired" };
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  return { user };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const result = await resolveLicenseUser();
  return "user" in result ? result.user : null;
}

export function unauthorized(reason: string = "login") {
  return Response.json({ error: "A valid ID-pass is required.", reason }, { status: 401 });
}

// ── Admin: track & manage passes ─────────────────────────────────────

/** Record a pass generated in the app so it shows up (as unused) in the admin list. */
export async function registerPass(idRaw: string) {
  const license = canonicalId(idRaw);
  if (!license) throw new Error("Invalid ID.");
  const prefix = license[0];
  const plan: LicensePlan = prefix === "T" ? "trial" : prefix === "H" ? "hunter" : "monarch";
  await db
    .insert(users)
    .values({ username: license, passHash: "offline-license", plan, isAdmin: prefix === "A" })
    .onConflictDoNothing();
  return license;
}

export async function listPasses() {
  const rows = await db.select().from(users).orderBy(desc(users.createdAt));
  return rows.map((u) => ({
    id: u.id,
    username: u.username,
    plan: planOf(u.plan).id,
    planLabel: planOf(u.plan).label,
    isAdmin: u.isAdmin,
    disabled: u.disabled,
    status: u.disabled ? "revoked" : !u.activatedAt ? "unused" : userExpired(u) ? "expired" : "active",
    activatedAt: u.activatedAt ? u.activatedAt.toISOString() : null,
    expiresAt: u.expiresAt ? u.expiresAt.toISOString() : null,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
  }));
}

export async function setPassDisabled(id: number, disabled: boolean) {
  await db.update(users).set({ disabled }).where(eq(users.id, id));
}

export async function deletePass(id: number) {
  await db.delete(users).where(eq(users.id, id));
}
