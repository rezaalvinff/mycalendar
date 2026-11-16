import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { Wordmark } from "@/components/logo";
import { isSupabaseConfigured } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh flex-col px-6 pt-safe">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
        <Wordmark className="mb-10" />
        {isSupabaseConfigured ? (
          <Suspense>
            <LoginForm />
          </Suspense>
        ) : (
          <SetupNotice />
        )}
      </div>
    </main>
  );
}
