import type { Metadata } from "next";
import { Suspense } from "react";
import { YearView } from "@/views/year-view";

export const metadata: Metadata = { title: "Tahun" };

export default function YearPage() {
  return (
    <Suspense>
      <YearView />
    </Suspense>
  );
}
