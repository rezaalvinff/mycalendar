import type { Metadata } from "next";
import { Wordmark } from "@/components/logo";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Kata sandi baru" };

export default function ResetPage() {
  return (
    <main className="flex min-h-dvh flex-col px-6 pt-safe">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
        <Wordmark className="mb-10" />
        <ResetForm />
      </div>
    </main>
  );
}
