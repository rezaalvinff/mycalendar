"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabase } from "@/lib/supabase/client";

export function ResetForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    const { error } = await getSupabase().auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error("Kata sandi gagal diperbarui", {
        description: /session/i.test(error.message)
          ? "Tautan sudah kedaluwarsa. Minta tautan baru dari halaman masuk."
          : error.message,
      });
      return;
    }
    toast.success("Kata sandi diperbarui");
    router.replace("/today");
    router.refresh();
  }

  return (
    <div className="animate-fade-up">
      <h1 className="font-display font-semibold tracking-tight text-[28px] leading-tight">Kata sandi baru</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">Masukkan kata sandi baru untuk akunmu.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">Kata sandi baru</Label>
          <Input
            id="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />}
          Simpan
        </Button>
      </form>
    </div>
  );
}
