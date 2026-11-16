"use client";

import { getSupabase } from "@/lib/supabase/client";
import { VAPID_PUBLIC_KEY } from "@/lib/env";

export type PushState =
  | "unsupported" // browser tidak mendukung Web Push
  | "needs-install" // iOS: harus dipasang ke Layar Utama dulu
  | "unconfigured" // VAPID public key belum diisi
  | "denied" // izin ditolak
  | "off" // didukung tetapi belum aktif di perangkat ini
  | "on"; // aktif

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

export async function getPushState(): Promise<PushState> {
  if (!pushSupported()) return isIOS() && !isStandalone() ? "needs-install" : "unsupported";
  if (!VAPID_PUBLIC_KEY) return "unconfigured";
  if (Notification.permission === "denied") return "denied";
  const registration = await getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  return subscription && Notification.permission === "granted" ? "on" : "off";
}

async function saveSubscription(subscription: PushSubscription) {
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("Subscription tidak lengkap");
  }
  const { error } = await getSupabase().rpc("save_push_subscription", {
    p_endpoint: json.endpoint,
    p_p256dh: json.keys.p256dh,
    p_auth: json.keys.auth,
    p_user_agent: navigator.userAgent,
  });
  if (error) throw new Error(error.message);
}

export async function enablePush(): Promise<PushState> {
  if (!pushSupported()) return getPushState();
  if (!VAPID_PUBLIC_KEY) return "unconfigured";

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";

  const registration = await getRegistration();
  if (!registration) return "unsupported";
  await navigator.serviceWorker.ready;

  const appKey = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
  let subscription = await registration.pushManager.getSubscription();

  // Jika subscription lama dibuat dengan VAPID key berbeda, buat ulang.
  if (subscription?.options.applicationServerKey) {
    const current = new Uint8Array(subscription.options.applicationServerKey);
    const same = current.length === appKey.length && current.every((b, i) => b === appKey[i]);
    if (!same) {
      await subscription.unsubscribe();
      subscription = null;
    }
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: appKey,
    });
  }
  await saveSubscription(subscription);
  return "on";
}

export async function disablePush(): Promise<PushState> {
  const registration = await getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    await getSupabase().from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
    await subscription.unsubscribe();
  }
  return getPushState();
}

/** Sinkronkan subscription perangkat ini ke akun yang sedang login (dipanggil saat app dibuka). */
export async function syncPushSubscription(): Promise<void> {
  if (!pushSupported() || !VAPID_PUBLIC_KEY || Notification.permission !== "granted") return;
  const registration = await getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) await saveSubscription(subscription);
}

/** Hapus subscription perangkat ini dari akun (dipanggil sebelum keluar). */
export async function detachPushSubscription(): Promise<void> {
  if (!pushSupported()) return;
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) {
    await getSupabase().from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
  }
}

export async function sendTestPush(): Promise<void> {
  const registration = await getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  const { error } = await getSupabase().functions.invoke("push-test", {
    body: { endpoint: subscription?.endpoint },
  });
  if (error) {
    let message = error.message;
    try {
      const context = (error as { context?: Response }).context;
      const body = context ? await context.json() : null;
      if (body?.error) message = body.error;
    } catch {
      // abaikan
    }
    throw new Error(message);
  }
}
