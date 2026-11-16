import type { VapidConfig } from "./webpush.ts";

export function requireEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

/**
 * Klien REST minimal (PostgREST + Auth) dengan service role.
 * Tanpa dependensi eksternal sehingga fungsi ringan dan cepat dimuat.
 * HANYA dipakai di server (Edge Function) — kunci ini tidak pernah dikirim ke browser.
 */
export class AdminClient {
  private readonly url: string;
  private readonly key: string;

  constructor() {
    this.url = requireEnv("SUPABASE_URL").replace(/\/$/, "");
    this.key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? requireEnv("SUPABASE_SECRET_KEY");
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = {
      apikey: this.key,
      "Content-Type": "application/json",
      ...extra,
    };
    // Kunci legacy berbentuk JWT juga dikirim sebagai Bearer; kunci sb_secret_* cukup lewat apikey.
    if (this.key.startsWith("eyJ") && !headers.Authorization) {
      headers.Authorization = `Bearer ${this.key}`;
    }
    return headers;
  }

  private async request<T>(path: string, init: RequestInit & { headers?: Record<string, string> } = {}): Promise<T> {
    const response = await fetch(`${this.url}${path}`, {
      ...init,
      headers: this.headers(init.headers),
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`${init.method ?? "GET"} ${path.split("?")[0]} → ${response.status}: ${text.slice(0, 300)}`);
    }
    return (text ? JSON.parse(text) : null) as T;
  }

  rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    return this.request<T>(`/rest/v1/rpc/${fn}`, { method: "POST", body: JSON.stringify(args) });
  }

  select<T>(table: string, query: string): Promise<T[]> {
    return this.request<T[]>(`/rest/v1/${table}?${query}`);
  }

  async update(table: string, filter: string, patch: Record<string, unknown>): Promise<void> {
    await this.request(`/rest/v1/${table}?${filter}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
      headers: { Prefer: "return=minimal" },
    });
  }

  async remove(table: string, filter: string): Promise<void> {
    await this.request(`/rest/v1/${table}?${filter}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
  }

  /** Memverifikasi access token pengguna ke Supabase Auth. */
  async getUser(accessToken: string): Promise<{ id: string } | null> {
    const response = await fetch(`${this.url}/auth/v1/user`, {
      headers: { apikey: this.key, Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) {
      await response.body?.cancel();
      return null;
    }
    const user = await response.json();
    return typeof user?.id === "string" ? { id: user.id } : null;
  }
}

/** Nilai aman untuk filter PostgREST `in.(...)` (UUID / angka). */
export function inList(values: (string | number)[]): string {
  return `in.(${values.map((v) => String(v).replace(/[^A-Za-z0-9-]/g, "")).join(",")})`;
}

export function getVapidConfig(): VapidConfig {
  return {
    publicKey: requireEnv("VAPID_PUBLIC_KEY"),
    privateKey: requireEnv("VAPID_PRIVATE_KEY"),
    subject: Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@example.com",
  };
}

export const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Perbandingan string dengan waktu konstan. */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
