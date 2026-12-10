import type { Goal } from "./types";

/** Format angka Indonesia (koma desimal), maksimal 2 angka di belakang koma. */
export function formatAmount(value: number): string {
  return value.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

/** Terima "12", "12,5", "12.5", atau "1.000" (pemisah ribuan). */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/\s/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Math.round(Number(s) * 100) / 100;
  return Number.isFinite(n) && n < 1e10 ? n : null;
}

/** `progress` bisa diisi nilai yang belum tersimpan (mis. saat menekan +/-). */
export function isGoalDone(goal: Goal, progress = goal.progress): boolean {
  return goal.target === null ? Boolean(goal.completed_at) : progress >= goal.target;
}

export function goalPercent(goal: Goal, progress = goal.progress): number {
  if (goal.target === null) return goal.completed_at ? 100 : 0;
  return Math.min(100, Math.floor((progress / goal.target) * 100));
}

/** Belum tercapai dulu (urutan dibuat), lalu yang tercapai. */
export function sortGoals(goals: Goal[]): Goal[] {
  return [...goals].sort((a, b) => {
    if (Boolean(a.completed_at) !== Boolean(b.completed_at)) return a.completed_at ? 1 : -1;
    if (a.position !== b.position) return a.position - b.position;
    return a.created_at < b.created_at ? -1 : 1;
  });
}
