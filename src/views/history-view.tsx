"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, ListSkeleton, PageHeader, SectionTitle } from "@/components/page-header";
import { TaskItem } from "@/components/task-item";
import { useDebounced } from "@/hooks/use-debounced";
import { CATEGORY_DOT, PRIORITY_OPTIONS } from "@/lib/constants";
import { useCategories, useHistory, type HistoryFilters } from "@/lib/queries";
import { keyOf, relativeDayLabel, todayKey } from "@/lib/time";
import type { Task } from "@/lib/types";
import { cn } from "@/lib/utils";

function groupDesc(tasks: Task[]) {
  const groups: { key: string; tasks: Task[] }[] = [];
  for (const task of tasks) {
    const key = keyOf(task.start_at);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.tasks.push(task);
    else groups.push({ key, tasks: [task] });
  }
  return groups;
}

export function HistoryView() {
  const params = useSearchParams();
  const { data: categories = [] } = useCategories();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [scope, setScope] = useState<HistoryFilters["scope"]>(params.get("scope") === "all" ? "all" : "past");
  const [categoryId, setCategoryId] = useState<HistoryFilters["categoryId"]>("all");
  const [priority, setPriority] = useState<HistoryFilters["priority"]>("all");
  const [status, setStatus] = useState<HistoryFilters["status"]>("all");
  const debouncedQ = useDebounced(q.trim(), 300);

  const filters: HistoryFilters = { q: debouncedQ, scope, categoryId, priority, status };
  const { data, isPending, error, refetch, fetchNextPage, hasNextPage, isFetchingNextPage, isFetching } =
    useHistory(filters);

  const tasks = data?.pages.flat() ?? [];
  const groups = groupDesc(tasks);
  const today = todayKey();
  const filtered = Boolean(debouncedQ) || categoryId !== "all" || priority !== "all" || status !== "all";

  return (
    <div className="mx-auto max-w-2xl px-4 lg:px-8">
      <PageHeader eyebrow="Arsip lengkap aktivitasmu" title="Riwayat" />

      <div className="sticky top-0 z-20 -mx-4 mt-5 bg-background/90 px-4 pt-safe pb-3 backdrop-blur-xl lg:-mx-8 lg:px-8">
        <div className="relative pt-2">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 mt-1 size-4 -translate-y-1/2 text-subtle-foreground" />
          <input
            type="search"
            value={q}
            autoFocus={params.get("focus") === "1"}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul atau catatan…"
            aria-label="Cari aktivitas"
            className="h-11 w-full rounded-full border border-input bg-surface pr-10 pl-10 text-base outline-none transition-[border-color,box-shadow] placeholder:text-subtle-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 md:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {isFetching && !isFetchingNextPage && q ? (
            <Loader2 className="absolute top-1/2 right-3.5 mt-1 size-4 -translate-y-1/2 animate-spin text-subtle-foreground" />
          ) : q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              className="absolute top-1/2 right-2 mt-1 -translate-y-1/2 rounded-full p-1.5 text-subtle-foreground hover:text-foreground"
              aria-label="Hapus pencarian"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        <div className="scrollbar-none mt-3 -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <div className="flex shrink-0 rounded-full bg-muted p-0.5">
            {(
              [
                { v: "past", l: "Lampau" },
                { v: "all", l: "Semua" },
              ] as const
            ).map((o) => (
              <button
                key={o.v}
                type="button"
                onClick={() => setScope(o.v)}
                className={cn(
                  "rounded-full px-3 py-1 text-[13px] transition-colors",
                  scope === o.v ? "bg-surface font-medium shadow-sm" : "text-muted-foreground",
                )}
              >
                {o.l}
              </button>
            ))}
          </div>

          <Select value={categoryId} onValueChange={(v) => setCategoryId(v)}>
            <SelectTrigger className="h-8 w-auto shrink-0 rounded-full text-[13px]" aria-label="Filter kategori">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua kategori</SelectItem>
              <SelectItem value="none">Tanpa kategori</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  <span className="flex items-center gap-2">
                    <span className={cn("size-2 rounded-full", CATEGORY_DOT[c.color])} />
                    {c.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priority} onValueChange={(v) => setPriority(v as HistoryFilters["priority"])}>
            <SelectTrigger className="h-8 w-auto shrink-0 rounded-full text-[13px]" aria-label="Filter prioritas">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua prioritas</SelectItem>
              {PRIORITY_OPTIONS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  Prioritas {p.label.toLowerCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={status} onValueChange={(v) => setStatus(v as HistoryFilters["status"])}>
            <SelectTrigger className="h-8 w-auto shrink-0 rounded-full text-[13px]" aria-label="Filter status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua status</SelectItem>
              <SelectItem value="done">Selesai</SelectItem>
              <SelectItem value="open">Belum selesai</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="-mx-3 mt-2">
        {isPending ? (
          <ListSkeleton rows={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : groups.length === 0 ? (
          <EmptyState
            title={filtered ? "Tidak ada yang cocok" : "Riwayat masih kosong"}
            description={
              filtered
                ? "Coba kata kunci atau filter lain."
                : "Aktivitas yang sudah lewat akan tersimpan di sini secara permanen."
            }
            action={
              filtered ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQ("");
                    setCategoryId("all");
                    setPriority("all");
                    setStatus("all");
                  }}
                >
                  Hapus filter
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-6 pt-2">
            {groups.map((g) => (
              <section key={g.key}>
                <SectionTitle
                  action={
                    <span className="tabular text-[12px] text-subtle-foreground">
                      {g.tasks.filter((t) => t.completed_at).length}/{g.tasks.length}
                    </span>
                  }
                >
                  {relativeDayLabel(g.key, today)}
                </SectionTitle>
                <div className="mt-1">
                  {g.tasks.map((task) => (
                    <TaskItem key={task.id} task={task} />
                  ))}
                </div>
              </section>
            ))}
            {hasNextPage && (
              <div className="flex justify-center pt-2 pb-4">
                <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                  {isFetchingNextPage && <Loader2 className="animate-spin" />}
                  Muat lebih banyak
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
