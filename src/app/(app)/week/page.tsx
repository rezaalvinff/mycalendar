import type { Metadata } from "next";
import { Suspense } from "react";
import { WeekView } from "@/views/week-view";

export const metadata: Metadata = { title: "Minggu" };

export default function WeekPage() {
  return (
    <Suspense>
      <WeekView />
    </Suspense>
  );
}
