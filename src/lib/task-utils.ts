import type { Task } from "./types";
import { keyOf, type DayKey } from "./time";

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

/** Urutan tampilan: tanpa jam dulu (berdasarkan prioritas), lalu berdasarkan jam. */
export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.all_day !== b.all_day) return a.all_day ? -1 : 1;
    if (a.all_day && b.all_day && a.priority !== b.priority) {
      return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    }
    if (a.start_at !== b.start_at) return a.start_at < b.start_at ? -1 : 1;
    return a.created_at < b.created_at ? -1 : 1;
  });
}

export function groupByDay(tasks: Task[]): Map<DayKey, Task[]> {
  const map = new Map<DayKey, Task[]>();
  for (const task of tasks) {
    const key = keyOf(task.start_at);
    const list = map.get(key);
    if (list) list.push(task);
    else map.set(key, [task]);
  }
  for (const [key, list] of map) map.set(key, sortTasks(list));
  return map;
}

export function percent(done: number, total: number): number {
  return total === 0 ? 0 : Math.round((done / total) * 100);
}
