import type { Metadata } from "next";
import { Suspense } from "react";
import { GoalsView } from "@/views/goals-view";

export const metadata: Metadata = { title: "Goals" };

export default function GoalsPage() {
  return (
    <Suspense>
      <GoalsView />
    </Suspense>
  );
}
