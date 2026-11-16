import type { Metadata } from "next";
import { Suspense } from "react";
import { MonthView } from "@/views/month-view";

export const metadata: Metadata = { title: "Bulan" };

export default function MonthPage() {
  return (
    <Suspense>
      <MonthView />
    </Suspense>
  );
}
