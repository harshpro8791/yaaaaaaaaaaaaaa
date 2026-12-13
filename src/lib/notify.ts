// Notification engine.
//  • App visible  → in-app heads-up banner (works everywhere, incl. WebView APKs)
//  • App hidden   → system notification via the service worker (if allowed)
//  • App closed   → Web Push from the server scheduler (Chrome / PWA / TWA)

import { IS_APK, nativeNotifyGranted, requestNativeNotifications } from "@/lib/native";
import { randomMentorQuote } from "@/lib/quotes";

export type NoticeTone = "quote" | "warn" | "alarm" | "info";
export type InAppNotice = { id: number; title: string; body: string; icon?: string; tone: NoticeTone };
type NoticeInput = Omit<InAppNotice, "id">;
type Listener = (notice: InAppNotice) => void;

const listeners = new Set<Listener>();
let seq = 0;
let reg: ServiceWorkerRegistration | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let running = false;

export function subscribeInApp(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function showInApp(notice: NoticeInput) {
  seq += 1;
  const full = { ...notice, id: seq };
  listeners.forEach((fn) => fn(full));
}

export async function ensureServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    reg = await navigator.serviceWorker.register("/sw.js");
    return reg;
  } catch {
    return null;
  }
}

export function systemPermission(): "unsupported" | NotificationPermission {
  if (IS_APK) return nativeNotifyGranted() ? "granted" : "default";
  if (typeof window === "undefined" || typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

export function pushSupported(): boolean {
  if (IS_APK) return false;
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
}

export async function requestNotificationPermission(): Promise<"unsupported" | NotificationPermission> {
  if (systemPermission() === "unsupported") return "unsupported";
  if (Notification.permission === "granted") return "granted";
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

/** Ask permission, then subscribe this device to server push if possible. */
export async function enableSystemNotifications(): Promise<{
  permission: "unsupported" | NotificationPermission;
  push: boolean;
}> {
  if (IS_APK) {
    const granted = await requestNativeNotifications();
    return { permission: granted ? "granted" : "denied", push: false };
  }
  const permission = await requestNotificationPermission();
  if (permission !== "granted") return { permission, push: false };
  const registration = await ensureServiceWorker();
  if (!registration || !pushSupported()) return { permission, push: false };
  try {
    const ready = await navigator.serviceWorker.ready;
    const { publicKey } = (await (await fetch("/api/push", { cache: "no-store" })).json()) as { publicKey: string };
    let sub = await ready.pushManager.getSubscription();
    if (!sub) {
      sub = await ready.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    const res = await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subscription: sub.toJSON() }),
    });
    return { permission, push: res.ok };
  } catch {
    return { permission, push: false };
  }
}

export async function isPushSubscribed(): Promise<boolean> {
  if (!pushSupported()) return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    return Boolean(await registration?.pushManager.getSubscription());
  } catch {
    return false;
  }
}

export async function disablePush() {
  if (!pushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const sub = await registration?.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
  } catch {
    /* ignore */
  }
}

function showSystem(notice: NoticeInput, tag: string) {
  if (systemPermission() !== "granted") return false;
  const icon = notice.icon ? new URL(notice.icon, window.location.origin).href : "/icons/icon-192.png";
  const payload = { type: "show-notification", title: notice.title, body: notice.body, icon, tag };
  const target = reg?.active ?? navigator.serviceWorker?.controller ?? null;
  if (target) {
    target.postMessage(payload);
    return true;
  }
  try {
    new Notification(notice.title, { body: notice.body, icon, tag });
    return true;
  } catch {
    return false;
  }
}

/** Route a notice to the best surface for the app's current state. */
export function notify(notice: NoticeInput, tag = "habits") {
  if (typeof document === "undefined") return;
  if (document.visibilityState === "visible") {
    showInApp(notice);
    return;
  }
  if (!showSystem(notice, tag)) showInApp(notice); // shown when the user returns
}

export function quoteNotice(): NoticeInput {
  const { mentor, quote } = randomMentorQuote();
  return { title: `${mentor.name} · ${mentor.title}`, body: quote, icon: mentor.image, tone: "quote" };
}

/** In-app test + a real server push to every subscribed device. */
export async function sendTestNotification(): Promise<{ sent: number; total: number } | null> {
  showInApp(quoteNotice());
  try {
    const res = await fetch("/api/push/test", { method: "POST" });
    return res.ok ? ((await res.json()) as { sent: number; total: number }) : null;
  } catch {
    return null;
  }
}

/** Random quote notices while the app is open (every ~4–9 minutes). */
export function startNotificationLoop() {
  stopNotificationLoop();
  running = true;
  const tick = () => {
    if (!running) return;
    notify(quoteNotice(), "quote");
    timer = setTimeout(tick, 240_000 + Math.random() * 300_000);
  };
  timer = setTimeout(tick, 60_000 + Math.random() * 60_000);
}

export function stopNotificationLoop() {
  running = false;
  if (timer) clearTimeout(timer);
  timer = null;
}

// Backwards-compatible name used by the You tab.
export function sendRandomQuoteNotification() {
  showInApp(quoteNotice());
}
