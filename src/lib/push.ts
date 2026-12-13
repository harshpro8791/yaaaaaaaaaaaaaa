import { eq, isNotNull } from "drizzle-orm";
import * as webpush from "web-push";

import { db } from "@/db";
import { pushSubscriptions } from "@/db/schema";
import { getMeta, setMeta } from "@/lib/queries";

export type PushPayload = {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  url?: string;
  requireInteraction?: boolean;
};

let publicKeyCache: string | null = null;

/** VAPID keys are generated once and stored in the database. */
export async function getVapidPublicKey(): Promise<string> {
  if (publicKeyCache) return publicKeyCache;
  let pub = await getMeta("vapid:public");
  let priv = await getMeta("vapid:private");
  if (!pub || !priv) {
    const keys = webpush.generateVAPIDKeys();
    pub = keys.publicKey;
    priv = keys.privateKey;
    await setMeta("vapid:public", pub);
    await setMeta("vapid:private", priv);
  }
  webpush.setVapidDetails("mailto:support@habits.app", pub, priv);
  publicKeyCache = pub;
  return pub;
}

export async function saveSubscription(
  userId: number,
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
) {
  // A device belongs to whoever signed in on it last.
  await db
    .insert(pushSubscriptions)
    .values({ userId, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth })
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    });
}

export async function removeSubscription(endpoint: string) {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}

export async function countSubscriptions(userId: number): Promise<number> {
  const rows = await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  return rows.length;
}

/** Accounts with at least one subscribed device. */
export async function usersWithSubscriptions(): Promise<number[]> {
  const rows = await db
    .selectDistinct({ userId: pushSubscriptions.userId })
    .from(pushSubscriptions)
    .where(isNotNull(pushSubscriptions.userId));
  return rows.map((r) => r.userId).filter((id): id is number => typeof id === "number");
}

export async function sendPushToUser(userId: number, payload: PushPayload): Promise<{ sent: number; total: number }> {
  await getVapidPublicKey();
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: payload.tag === "alarm" ? 600 : 3600, urgency: payload.tag === "alarm" ? "high" : "normal" },
        );
        sent += 1;
      } catch (error) {
        const code = (error as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await removeSubscription(s.endpoint); // expired
      }
    }),
  );
  return { sent, total: subs.length };
}
