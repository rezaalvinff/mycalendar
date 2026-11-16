"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CalendarTabs, ErrorState, PageHeader, PeriodNav, SectionTitle } from "@/components/page-header";
import { TaskChip } from "@/components/task-chip";
import { TaskItem } from "@/components/task-item";
import { useTaskEditor } from "@/components/task-editor";
import { useDayParam } from "@/hooks/use-day-param";
import { CATEGORY_DOT } from "@/lib/constants";
import { useCategoryMap, useTasksInRange } from "@/lib/queries";
import { groupByDay } from "@/lib/task-utils";
import {
  WEEKDAY_SHORT,
  addDays,
  addMonths,
  dayOf,
  formatDayLong,
  formatMonthYear,
  isSameMonth,
  monthGrid,
  startOfMonth,
  todayKey,
} from "@/lib/time";
import { cn } from "@/lib/utils";

const MAX_CHIPS = 3;

export function MonthView() {
  const [selected, setSelected] = useDayParam();
  const today = todayKey();
  const month = startOfMonth(selected);
  const grid = monthGrid(selected);
  const isCurrent = month === startOfMonth(today);
  const { openNew } = useTaskEditor();
  const categories = useCategoryMap();

  const { data: tasks = [], isPending, error, refetch } = useTasksInRange(grid[0], addDays(grid[grid.length - 1], 1));
  const byDay = groupByDay(tasks);
  const inMonth = grid.filter((k) => isSameMonth(k, month)).flatMap((k) => byDay.get(k) ?? []);
  const doneCount = inMonth.filter((t) => t.completed_at).length;
  const selectedTasks = byDay.get(selected) ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 lg:px-8">
      <PageHeader
        eyebrow={isCurrent ? "Bulan ini" : "Bulan"}
        title={formatMonthYear(month)}
        actions={
          <PeriodNav
            isCurrent={isCurrent}
            todayLabel="Bulan ini"
            onPrev={() => setSelected(startOfMonth(addMonths(month, -1)))}
            onNext={() => setSelected(startOfMonth(addMonths(month, 1)))}
            onToday={() => setSelected(today)}
            prevLabel="Bulan sebelumnya"
            nextLabel="Bulan berikutnya"
          />
        }
      >
        <CalendarTabs />
        <p className="mt-4 text-[13px] text-muted-foreground">
          {isPending
            ? "Memuat…"
            : inMonth.length === 0
              ? "Belum ada aktivitas bulan ini"
              : `${inMonth.length} aktivitas · ${doneCount} selesai`}
        </p>
      </PageHeader>

      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          <div className={cn("mt-5 lg:mt-6", isPending && "opacity-60")}>
            <div className="grid grid-cols-7 pb-2 text-center text-[12px] text-muted-foreground lg:text-left">
              {WEEKDAY_SHORT.map((d) => (
                <span key={d} className="lg:px-2">
                  {d}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 overflow-hidden lg:rounded-2xl lg:border lg:border-border">
              {grid.map((key, i) => {
                const list = byDay.get(key) ?? [];
                const outside = !isSameMonth(key, month);
                const isToday = key === today;
                const isSelected = key === selected;
                return (
                  <div
                    key={key}
                    role="button"
                    tabIndex={0}
                    aria-label={formatDayLong(key)}
                    aria-pressed={isSelected}
                    onClick={() => setSelected(key)}
                    onDoubleClick={() => openNew({ date: key })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelected(key);
                      }
                    }}
                    className={cn(
                      "group relative flex cursor-pointer flex-col items-center py-1.5 outline-none lg:min-h-[7.5rem] lg:items-stretch lg:border-border lg:p-1.5",
                      i % 7 !== 0 && "lg:border-l",
                      i >= 7 && "lg:border-t",
                      outside && "lg:bg-muted/40",
                      "focus-visible:bg-muted/60",
                    )}
                  >
                    <div className="flex items-center justify-between lg:px-1">
                      <span
                        className={cn(
                          "tabular flex size-9 items-center justify-center rounded-full text-[15px] transition-colors lg:size-7 lg:text-[13px]",
                          outside && "text-subtle-foreground",
                          isSelected
                            ? "bg-foreground text-background"
                            : isToday
                              ? "bg-primary text-primary-foreground"
                              : "group-hover:bg-muted",
                        )}
                      >
                        {dayOf(key)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openNew({ date: key });
                        }}
                        className="hidden rounded-full p-1 text-subtle-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100 lg:block"
                        aria-label={`Tambah aktivitas ${formatDayLong(key)}`}
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>

                    {/* ponsel: titik */}
                    <div className="mt-0.5 flex h-1.5 gap-0.5 lg:hidden">
                      {list.slice(0, 3).map((t) => {
                        const cat = t.category_id ? categories.get(t.category_id) : undefined;
                        return (
                          <span
                            key={t.id}
                            className={cn(
                              "size-1.5 rounded-full",
                              cat ? CATEGORY_DOT[cat.color] : "bg-subtle-foreground",
                              t.completed_at && "opacity-35",
                            )}
                          />
                        );
                      })}
                    </div>

                    {/* desktop: judul */}
                    <div className="mt-1 hidden flex-col gap-0.5 lg:flex">
                      {list.slice(0, MAX_CHIPS).map((t) => (
                        <TaskChip key={t.id} task={t} className="py-0.5" />
                      ))}
                      {list.length > MAX_CHIPS && (
                        <Link
                          href={`/today?d=${key}`}
                          onClick={(e) => e.stopPropagation()}
                          className="px-2 text-[12px] text-muted-foreground hover:text-foreground"
                        >
                          +{list.length - MAX_CHIPS} lainnya
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Daftar hari terpilih */}
          <section className="mt-6 -mx-3 lg:mx-auto lg:mt-10 lg:max-w-2xl">
            <SectionTitle
              action={
                <Link href={`/today?d=${selected}`} className="text-[13px] text-primary hover:underline">
                  Buka hari
                </Link>
              }
            >
              {formatDayLong(selected, false)}
            </SectionTitle>
            {selectedTasks.length > 0 ? (
              <div className="mt-1">
                {selectedTasks.map((task) => (
                  <TaskItem key={task.id} task={task} />
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between px-3 py-4">
                <p className="text-sm text-subtle-foreground">Tidak ada aktivitas.</p>
                <Button variant="outline" size="sm" onClick={() => openNew({ date: selected })}>
                  <Plus /> Tambah
                </Button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
