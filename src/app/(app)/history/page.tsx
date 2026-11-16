import type { Metadata } from "next";
import { Suspense } from "react";
import { HistoryView } from "@/views/history-view";

export const metadata: Metadata = { title: "Riwayat" };

export default function HistoryPage() {
  return (
    <Suspense>
      <HistoryView />
    </Suspense>
  );
}
