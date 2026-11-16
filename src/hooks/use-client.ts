"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** true setelah hydrate di browser (false saat render server). */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** Nilai yang hanya bisa dihitung di browser (mis. user agent). */
export function useClientValue<T extends string | number | boolean | null>(
  getValue: () => T,
  serverValue: T,
): T {
  return useSyncExternalStore(noopSubscribe, getValue, () => serverValue);
}
