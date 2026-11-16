import type { Metadata } from "next";
import { Suspense } from "react";
import { DayView } from "@/views/day-view";

export const metadata: Metadata = { title: "Hari ini" };

export default function TodayPage() {
  return (
    <Suspense>
      <DayView />
    </Suspense>
  );
}
