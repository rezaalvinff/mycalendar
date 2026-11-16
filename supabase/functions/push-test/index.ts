// Edge Function: push-test
// Mengirim notifikasi uji ke perangkat pengguna yang sedang login,
// melewati jalur yang sama dengan pengingat sungguhan.

import { AdminClient, corsHeaders, getVapidConfig, inList, json } from "../_shared/env.ts";
import { sendWebPush } from "../_shared/webpush.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "unauthorized" }, 401);

  const db = new AdminClient();
  const user = await db.getUser(token);
  if (!user) return json({ error: "unauthorized" }, 401);

  let endpoint: string | undefined;
  try {
    const body = await req.json();
    if (typeof body?.endpoint === "string") endpoint = body.endpoint;
  } catch {
    // body opsional
  }

  type Sub = { id: string; endpoint: string; p256dh: string; auth: string };
  let subs: Sub[];
  try {
    subs = await db.select<Sub>(
      "push_subscriptions",
      `select=id,endpoint,p256dh,auth&user_id=${inList([user.id])}` +
        (endpoint ? `&endpoint=eq.${encodeURIComponent(endpoint)}` : ""),
    );
  } catch (error) {
    return json({ error: String(error) }, 500);
  }
  if (subs.length === 0) {
    return json({ error: "Perangkat ini belum terdaftar untuk notifikasi." }, 404);
  }

  const vapid = getVapidConfig();
  const payload = JSON.stringify({
    title: "Dayline",
    body: "Notifikasi aktif. Pengingat aktivitas akan muncul seperti ini.",
    url: "/settings",
    tag: "dayline-test",
  });

  const results = await Promise.all(
    subs.map(async (sub) => {
      const result = await sendWebPush(
        { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
        payload,
        vapid,
        { ttl: 300, urgency: "high" },
      );
      if (result.gone) {
        await db.remove("push_subscriptions", `id=${inList([sub.id])}`).catch(() => undefined);
      }
      return result;
    }),
  );

  const sent = results.filter((r) => r.ok).length;
  if (sent === 0) {
    return json(
      { error: "Gagal mengirim notifikasi.", details: results.map((r) => r.status) },
      502,
    );
  }
  return json({ sent });
});
