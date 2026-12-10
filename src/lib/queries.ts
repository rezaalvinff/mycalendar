"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import type { Category, DayCount, Goal, GoalInput, Profile, Task, TaskInput } from "@/lib/types";
import { rangeOf, startOfDay, todayKey, type DayKey } from "@/lib/time";

const TASK_COLUMNS =
  "id, user_id, title, notes, category_id, priority, start_at, end_at, all_day, reminders, completed_at, created_at, updated_at";

const PAGE = 1000; // batas baris default PostgREST

function fail(error: { message: string } | null): never | void {
  if (error) throw new Error(error.message);
}

// ------------------------------------------------------------------
// Profil & kategori
// ------------------------------------------------------------------

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async (): Promise<Profile> => {
      const supabase = getSupabase();
      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, timezone, default_reminders")
        .maybeSingle();
      fail(error);
      if (data) return data as Profile;
      // Profil belum ada (mis. akun dibuat sebelum trigger dipasang)
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi berakhir. Silakan masuk kembali.");
      const { data: created, error: insertError } = await supabase
        .from("profiles")
        .upsert({ id: user.id })
        .select("id, display_name, timezone, default_reminders")
        .single();
      fail(insertError);
      return created as Profile;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Pick<Profile, "display_name" | "default_reminders">>) => {
      const profile = qc.getQueryData<Profile>(["profile"]);
      if (!profile) throw new Error("Profil belum dimuat");
      const { error } = await getSupabase().from("profiles").update(patch).eq("id", profile.id);
      fail(error);
      return patch;
    },
    onMutate: (patch) => {
      const prev = qc.getQueryData<Profile>(["profile"]);
      if (prev) qc.setQueryData(["profile"], { ...prev, ...patch });
      return { prev };
    },
    onError: (error, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["profile"], ctx.prev);
      toast.error("Gagal menyimpan pengaturan", { description: error.message });
    },
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: async (): Promise<Category[]> => {
      const { data, error } = await getSupabase()
        .from("categories")
        .select("id, user_id, name, color, position, created_at")
        .order("position")
        .order("created_at");
      fail(error);
      return (data ?? []) as Category[];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useCategoryMap() {
  const { data } = useCategories();
  return new Map((data ?? []).map((c) => [c.id, c]));
}

export function useSaveCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: Partial<Category> & { name: string }) => {
      const supabase = getSupabase();
      const name = input.name.trim();
      if (input.id) {
        const { error } = await supabase
          .from("categories")
          .update({ name, color: input.color })
          .eq("id", input.id);
        fail(error);
      } else {
        const existing = qc.getQueryData<Category[]>(["categories"]) ?? [];
        const position = existing.reduce((max, c) => Math.max(max, c.position), -1) + 1;
        const { error } = await supabase
          .from("categories")
          .insert({ name, color: input.color ?? "sage", position });
        fail(error);
      }
    },
    onError: (error) =>
      toast.error("Kategori gagal disimpan", {
        description: /duplicate|unique/i.test(error.message)
          ? "Nama kategori sudah dipakai."
          : error.message,
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["categories"] }),
  });
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getSupabase().from("categories").delete().eq("id", id);
      fail(error);
    },
    onError: (error) => toast.error("Kategori gagal dihapus", { description: error.message }),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["tasks"] });
      qc.invalidateQueries({ queryKey: ["goals"] });
    },
  });
}

// ------------------------------------------------------------------
// Aktivitas
// ------------------------------------------------------------------

async function fetchTasksBetween(from: string, to: string): Promise<Task[]> {
  const supabase = getSupabase();
  const all: Task[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from("tasks")
      .select(TASK_COLUMNS)
      .gte("start_at", from)
      .lt("start_at", to)
      .order("start_at")
      .order("created_at")
      .range(offset, offset + PAGE - 1);
    fail(error);
    all.push(...((data ?? []) as Task[]));
    if (!data || data.length < PAGE) break;
  }
  return all;
}

/** Aktivitas dengan start_at di rentang hari [fromKey, toKeyExclusive). */
export function useTasksInRange(fromKey: DayKey, toKeyExclusive: DayKey) {
  const { from, to } = rangeOf(fromKey, toKeyExclusive);
  return useQuery({
    queryKey: ["tasks", "range", from, to],
    queryFn: () => fetchTasksBetween(from, to),
  });
}

/** Aktivitas belum selesai dari hari-hari sebelumnya. */
export function useOverdueTasks(enabled = true) {
  const today = todayKey();
  return useQuery({
    queryKey: ["tasks", "overdue", today],
    enabled,
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await getSupabase()
        .from("tasks")
        .select(TASK_COLUMNS)
        .is("completed_at", null)
        .lt("start_at", startOfDay(today).toISOString())
        .order("start_at", { ascending: false })
        .limit(50);
      fail(error);
      return (data ?? []) as Task[];
    },
  });
}

/** Aktivitas mendatang yang belum selesai. */
export function useUpcomingTasks(limit = 5) {
  return useQuery({
    queryKey: ["tasks", "upcoming", limit],
    queryFn: async (): Promise<Task[]> => {
      const supabase = getSupabase();
      const now = new Date().toISOString();
      const today = startOfDay(todayKey()).toISOString();
      // Aktivitas berjam yang belum dimulai, atau aktivitas sepanjang hari mulai hari ini.
      const { data, error } = await supabase
        .from("tasks")
        .select(TASK_COLUMNS)
        .is("completed_at", null)
        .or(`start_at.gte."${now}",and(all_day.eq.true,start_at.gte."${today}")`)
        .order("start_at")
        .limit(limit);
      fail(error);
      return (data ?? []) as Task[];
    },
  });
}

export function useTask(id: string | null) {
  return useQuery({
    queryKey: ["tasks", "one", id],
    enabled: Boolean(id),
    queryFn: async (): Promise<Task | null> => {
      const { data, error } = await getSupabase()
        .from("tasks")
        .select(TASK_COLUMNS)
        .eq("id", id!)
        .maybeSingle();
      fail(error);
      return (data as Task) ?? null;
    },
  });
}

export function useDayCounts(fromKey: DayKey, toKeyExclusive: DayKey) {
  const { from, to } = rangeOf(fromKey, toKeyExclusive);
  return useQuery({
    queryKey: ["counts", from, to],
    queryFn: async (): Promise<DayCount[]> => {
      const { data, error } = await getSupabase().rpc("task_day_counts", {
        p_from: from,
        p_to: to,
      });
      fail(error);
      return (data ?? []) as DayCount[];
    },
  });
}

export interface HistoryFilters {
  q: string;
  categoryId: string | "all" | "none";
  priority: "all" | "low" | "medium" | "high";
  status: "all" | "done" | "open";
  scope: "past" | "all";
}

const HISTORY_PAGE = 40;

function sanitizeSearch(q: string): string {
  // Hilangkan karakter yang punya arti khusus pada filter PostgREST / LIKE.
  return q.replace(/[%_\\(),."*:]/g, " ").replace(/\s+/g, " ").trim();
}

export function useHistory(filters: HistoryFilters) {
  return useInfiniteQuery({
    queryKey: ["tasks", "history", filters],
    initialPageParam: 0,
    queryFn: async ({ pageParam }): Promise<Task[]> => {
      let query = getSupabase().from("tasks").select(TASK_COLUMNS);
      if (filters.scope === "past") {
        query = query.lt("start_at", new Date().toISOString());
      }
      const q = sanitizeSearch(filters.q);
      if (q) query = query.or(`title.ilike."*${q}*",notes.ilike."*${q}*"`);
      if (filters.categoryId === "none") query = query.is("category_id", null);
      else if (filters.categoryId !== "all") query = query.eq("category_id", filters.categoryId);
      if (filters.priority !== "all") query = query.eq("priority", filters.priority);
      if (filters.status === "done") query = query.not("completed_at", "is", null);
      if (filters.status === "open") query = query.is("completed_at", null);

      const { data, error } = await query
        .order("start_at", { ascending: false })
        .order("created_at", { ascending: false })
        .range(pageParam, pageParam + HISTORY_PAGE - 1);
      fail(error);
      return (data ?? []) as Task[];
    },
    getNextPageParam: (last, pages) =>
      last.length < HISTORY_PAGE ? undefined : pages.length * HISTORY_PAGE,
  });
}

// ------------------------------------------------------------------
// Mutasi aktivitas
// ------------------------------------------------------------------

type TaskCache = Task[] | InfiniteData<Task[]> | Task | null | undefined;

function patchTaskCaches(qc: QueryClient, id: string, patch: Partial<Task> | null) {
  qc.setQueriesData<TaskCache>({ queryKey: ["tasks"] }, (old) => {
    if (!old) return old;
    const apply = (list: Task[]) =>
      patch === null
        ? list.filter((t) => t.id !== id)
        : list.map((t) => (t.id === id ? { ...t, ...patch } : t));
    if (Array.isArray(old)) return apply(old);
    if ("pages" in old) return { ...old, pages: old.pages.map(apply) };
    if ("id" in old && old.id === id) return patch === null ? null : { ...old, ...patch };
    return old;
  });
}

function invalidateTasks(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: ["tasks"] });
  qc.invalidateQueries({ queryKey: ["counts"] });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: TaskInput): Promise<Task> => {
      const { data, error } = await getSupabase()
        .from("tasks")
        .insert(input)
        .select(TASK_COLUMNS)
        .single();
      fail(error);
      return data as Task;
    },
    onError: (error) => toast.error("Aktivitas gagal disimpan", { description: error.message }),
    onSettled: () => invalidateTasks(qc),
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<TaskInput> & { completed_at?: string | null } }) => {
      const { data, error } = await getSupabase()
        .from("tasks")
        .update(patch)
        .eq("id", id)
        .select(TASK_COLUMNS)
        .single();
      fail(error);
      return data as Task;
    },
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ["tasks"] });
      patchTaskCaches(qc, id, patch as Partial<Task>);
    },
    onError: (error) => toast.error("Perubahan gagal disimpan", { description: error.message }),
    onSettled: () => invalidateTasks(qc),
  });
}

export function useToggleTask() {
  const update = useUpdateTask();
  return (task: Task) =>
    update.mutate({
      id: task.id,
      patch: { completed_at: task.completed_at ? null : new Date().toISOString() },
    });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (task: Task) => {
      const { error } = await getSupabase().from("tasks").delete().eq("id", task.id);
      fail(error);
      return task;
    },
    onMutate: async (task) => {
      await qc.cancelQueries({ queryKey: ["tasks"] });
      patchTaskCaches(qc, task.id, null);
    },
    onError: (error) => toast.error("Aktivitas gagal dihapus", { description: error.message }),
    onSettled: () => invalidateTasks(qc),
  });
}

// ------------------------------------------------------------------
// Goals tahunan
// ------------------------------------------------------------------

const GOAL_COLUMNS =
  "id, user_id, year, title, notes, category_id, target, progress, unit, completed_at, position, created_at, updated_at";

/** Angka dari kolom numeric bisa datang sebagai string; normalkan ke number. */
function normalizeGoal(row: Goal): Goal {
  return {
    ...row,
    target: row.target === null ? null : Number(row.target),
    progress: Number(row.progress),
  };
}

/** Status tercapai yang sama dengan trigger database (untuk pembaruan optimistis). */
function withCompletion(goal: Goal): Goal {
  if (goal.target === null) return goal;
  const reached = goal.progress >= goal.target;
  return {
    ...goal,
    completed_at: reached ? (goal.completed_at ?? new Date().toISOString()) : null,
  };
}

export function useGoals(year: number) {
  return useQuery({
    queryKey: ["goals", year],
    queryFn: async (): Promise<Goal[]> => {
      const { data, error } = await getSupabase()
        .from("goals")
        .select(GOAL_COLUMNS)
        .eq("year", year)
        .order("position")
        .order("created_at");
      fail(error);
      return ((data ?? []) as Goal[]).map(normalizeGoal);
    },
  });
}

function patchGoalCaches(qc: QueryClient, id: string, patch: Partial<Goal> | null) {
  qc.setQueriesData<Goal[]>({ queryKey: ["goals"] }, (old) => {
    if (!old) return old;
    if (patch === null) return old.filter((g) => g.id !== id);
    return old.map((g) => (g.id === id ? withCompletion({ ...g, ...patch }) : g));
  });
}

export function useCreateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: GoalInput): Promise<Goal> => {
      const existing = qc.getQueryData<Goal[]>(["goals", input.year]) ?? [];
      const position = existing.reduce((max, g) => Math.max(max, g.position), -1) + 1;
      const { data, error } = await getSupabase()
        .from("goals")
        .insert({ ...input, position })
        .select(GOAL_COLUMNS)
        .single();
      fail(error);
      return normalizeGoal(data as Goal);
    },
    onError: (error) => toast.error("Goal gagal disimpan", { description: error.message }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });
}

export function useUpdateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<GoalInput> & { completed_at?: string | null };
    }): Promise<Goal> => {
      const { data, error } = await getSupabase()
        .from("goals")
        .update(patch)
        .eq("id", id)
        .select(GOAL_COLUMNS)
        .single();
      fail(error);
      return normalizeGoal(data as Goal);
    },
    onMutate: async ({ id, patch }) => {
      await qc.cancelQueries({ queryKey: ["goals"] });
      patchGoalCaches(qc, id, patch as Partial<Goal>);
    },
    onError: (error) => toast.error("Perubahan goal gagal disimpan", { description: error.message }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (goal: Goal) => {
      const { error } = await getSupabase().from("goals").delete().eq("id", goal.id);
      fail(error);
    },
    onMutate: async (goal) => {
      await qc.cancelQueries({ queryKey: ["goals"] });
      patchGoalCaches(qc, goal.id, null);
    },
    onError: (error) => toast.error("Goal gagal dihapus", { description: error.message }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["goals"] }),
  });
}
