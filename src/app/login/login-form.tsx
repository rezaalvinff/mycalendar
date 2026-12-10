"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup" | "reset";

const COPY: Record<Mode, { title: string; subtitle: string; action: string }> = {
  signin: {
    title: "Selamat datang kembali",
    subtitle: "Masuk untuk melihat rencanamu hari ini.",
    action: "Masuk",
  },
  signup: {
    title: "Mulai dengan tenang",
    subtitle: "Buat akun untuk menyimpan seluruh aktivitasmu.",
    action: "Buat akun",
  },
  reset: {
    title: "Atur ulang kata sandi",
    subtitle: "Kami akan mengirim tautan ke email kamu.",
    action: "Kirim tautan",
  },
};

function translateError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Email atau kata sandi salah.";
  if (/email not confirmed/i.test(message)) return "Email belum dikonfirmasi. Cek kotak masuk kamu.";
  if (/already registered|already exists/i.test(message)) return "Email ini sudah terdaftar. Silakan masuk.";
  if (/password should be at least/i.test(message)) return "Kata sandi minimal 6 karakter.";
  if (/rate limit/i.test(message)) return "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.";
  return message;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(
    params.get("error") === "link" ? "Tautan tidak valid atau sudah kedaluwarsa." : null,
  );

  const next = (() => {
    const value = params.get("next");
    return value && value.startsWith("/") && !value.startsWith("//") ? value : "/";
  })();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setNotice(null);
    const supabase = getSupabase();
    const callback = `${window.location.origin}/auth/callback`;

    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
        return;
      }

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${callback}?next=/today`,
            data: { display_name: name.trim() || undefined },
          },
        });
        if (error) throw error;
        if (data.session) {
          router.replace("/today");
          router.refresh();
          return;
        }
        setNotice("Cek email kamu untuk konfirmasi akun, lalu masuk.");
        setMode("signin");
        return;
      }

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${callback}?next=/auth/reset`,
      });
      if (error) throw error;
      setNotice("Jika email terdaftar, tautan atur ulang kata sandi sudah dikirim.");
      setMode("signin");
    } catch (error) {
      toast.error(translateError(error instanceof Error ? error.message : String(error)));
    } finally {
      setLoading(false);
    }
  }

  const copy = COPY[mode];

  return (
    <div className="animate-fade-up">
      <h1 className="font-display font-semibold tracking-tight text-[28px] leading-tight">{copy.title}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{copy.subtitle}</p>

      {notice && (
        <p className="mt-6 rounded-lg bg-accent px-3 py-2.5 text-sm text-accent-foreground" role="status">
          {notice}
        </p>
      )}

      <form onSubmit={submit} className="mt-8 space-y-4">
        {mode === "signup" && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Nama panggilan</Label>
            <Input
              id="name"
              autoComplete="nickname"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              placeholder="Opsional"
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        {mode !== "reset" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Kata sandi</Label>
              {mode === "signin" && (
                <button
                  type="button"
                  onClick={() => setMode("reset")}
                  className="text-[13px] text-muted-foreground hover:text-foreground"
                >
                  Lupa?
                </button>
              )}
            </div>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        )}
        <Button type="submit" className="w-full" size="lg" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />}
          {copy.action}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted-foreground">
        {mode === "signin" ? "Belum punya akun? " : "Sudah punya akun? "}
        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setNotice(null);
          }}
          className={cn("font-medium text-foreground underline-offset-4 hover:underline")}
        >
          {mode === "signin" ? "Daftar" : "Masuk"}
        </button>
      </p>
    </div>
  );
}
