"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { isDayKey, todayKey, type DayKey } from "@/lib/time";

/** Tanggal aktif dari query string `?d=YYYY-MM-DD` (default: hari ini). */
export function useDayParam(): [DayKey, (key: DayKey) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const raw = params.get("d");
  const key = isDayKey(raw) ? raw : todayKey();

  const setKey = useCallback(
    (next: DayKey) => {
      const search = new URLSearchParams(params.toString());
      if (next === todayKey()) search.delete("d");
      else search.set("d", next);
      const qs = search.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  return [key, setKey];
}
