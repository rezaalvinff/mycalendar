// Edge Function: send-reminders
// Dipanggil oleh Supabase Cron setiap menit (lihat migrasi reminder_cron).
// Mengambil pengingat jatuh tempo secara atomik lalu mengirim Web Push
// ke semua perangkat milik pengguna.

import { AdminClient, getVapidConfig, inList, json, requireEnv, safeEqual } from "../_shared/env.ts";
import { buildReminderMessage } from "../_shared/message.ts";
import { sendWebPush, type PushResult } from "../_shared/webpush.ts";

interface ClaimedJob {
  job_id: number;
  task_id: string;
  user_id: string;
  offset_minutes: number;
  fire_at: string;
  attempts: number;
  title: string;
  start_at: string;
  all_day: boolean;
  completed_at: string | null;
}

interface SubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

const MAX_ATTEMPTS = 3;
// Pengingat yang terlambat lebih dari ini (mis. setelah gangguan) tidak dikirim lagi.
const STALE_AFTER_MS = 30 * 60 * 1000;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  const expected = requireEnv("CRON_SECRET");
  const provided =
    req.headers.get("x-cron-secret") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  if (!safeEqual(provided, expected)) return json({ error: "unauthorized" }, 401);

  const db = new AdminClient();
  const vapid = getVapidConfig();

  let jobs: ClaimedJob[];
  try {
    jobs = await db.rpc<ClaimedJob[]>("claim_due_reminders", { p_limit: 200 });
  } catch (error) {
    console.error("claim_due_reminders failed", error);
    return json({ error: String(error) }, 500);
  }
  if (!jobs || jobs.length === 0) return json({ processed: 0 });

  const userIds = [...new Set(jobs.map((j) => j.user_id))];
  let subsData: SubscriptionRow[];
  try {
    subsData = await db.select<SubscriptionRow>(
      "push_subscriptions",
      `select=id,user_id,endpoint,p256dh,auth&user_id=${inList(userIds)}`,
    );
  } catch (error) {
    console.error("load subscriptions failed", error);
    // Kembalikan job ke antrean agar dicoba lagi pada menit berikutnya.
    await db
      .update("reminder_jobs", `id=${inList(jobs.map((j) => j.job_id))}`, {
        status: "pending",
        locked_at: null,
        last_error: String(error).slice(0, 300),
      })
      .catch((e) => console.error("requeue failed", e));
    return json({ error: String(error) }, 500);
  }

  const subsByUser = new Map<string, SubscriptionRow[]>();
  for (const sub of subsData ?? []) {
    const list = subsByUser.get(sub.user_id) ?? [];
    list.push(sub);
    subsByUser.set(sub.user_id, list);
  }

  const goneSubscriptions = new Set<string>();
  const summary = { sent: 0, skipped: 0, failed: 0, retry: 0 };

  await Promise.all(
    jobs.map(async (job) => {
      const finish = async (status: string, lastError: string | null) => {
        const patch: Record<string, unknown> = { status, last_error: lastError };
        if (status === "sent") patch.sent_at = new Date().toISOString();
        if (status === "pending") patch.locked_at = null;
        await db
          .update("reminder_jobs", `id=eq.${Number(job.job_id)}`, patch)
          .catch((e) => console.error("update job failed", job.job_id, e));
      };

      if (job.completed_at) {
        summary.skipped++;
        return finish("skipped", "task completed");
      }
      if (Date.now() - new Date(job.fire_at).getTime() > STALE_AFTER_MS) {
        summary.skipped++;
        return finish("skipped", "stale");
      }

      const subs = subsByUser.get(job.user_id) ?? [];
      if (subs.length === 0) {
        summary.skipped++;
        return finish("skipped", "no push subscription");
      }

      const message = buildReminderMessage({
        taskId: job.task_id,
        title: job.title,
        startAt: job.start_at,
        allDay: job.all_day,
        offsetMinutes: job.offset_minutes,
      });
      const payload = JSON.stringify({ ...message, jobId: job.job_id });

      const results: PushResult[] = await Promise.all(
        subs.map(async (sub) => {
          const result = await sendWebPush(
            { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
            payload,
            vapid,
            { ttl: 60 * 60, urgency: "high" },
          );
          if (result.gone) goneSubscriptions.add(sub.id);
          return result;
        }),
      );

      if (results.some((r) => r.ok)) {
        summary.sent++;
        return finish("sent", null);
      }
      const lastError = results.map((r) => `${r.status} ${r.body ?? ""}`.trim()).join("; ");
      if (results.some((r) => r.retryable) && job.attempts < MAX_ATTEMPTS) {
        summary.retry++;
        return finish("pending", lastError);
      }
      summary.failed++;
      return finish(results.every((r) => r.gone) ? "skipped" : "failed", lastError);
    }),
  );

  if (goneSubscriptions.size > 0) {
    await db
      .remove("push_subscriptions", `id=${inList([...goneSubscriptions])}`)
      .catch((e) => console.error("remove subscriptions failed", e));
  }

  return json({ processed: jobs.length, ...summary, removedSubscriptions: goneSubscriptions.size });
});
