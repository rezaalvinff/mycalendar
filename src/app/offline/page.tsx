import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center">
      <Logo className="size-12" />
      <div className="space-y-1.5">
        <h1 className="font-display font-semibold tracking-tight text-2xl">Kamu sedang offline</h1>
        <p className="max-w-xs text-sm text-muted-foreground">
          Dayline membutuhkan koneksi internet untuk memuat dan menyimpan aktivitas.
        </p>
      </div>
      <RetryButton />
    </main>
  );
}
