"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { CalendarTabs, ErrorState, PageHeader, PeriodNav } from "@/components/page-header";
import { TaskChip } from "@/components/task-chip";
import { TaskItem } from "@/components/task-item";
import { useTaskEditor } from "@/components/task-editor";
import { useDayParam } from "@/hooks/use-day-param";
import { useTasksInRange } from "@/lib/queries";
import { groupByDay } from "@/lib/task-utils";
import {
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  addDays,
  dayOf,
  formatWeekRange,
  startOfWeek,
  todayKey,
  weekDays,
} from "@/lib/time";
import { cn } from "@/lib/utils";

export function WeekView() {
  const [anchor, setAnchor] = useDayParam();
  const today = todayKey();
  const start = startOfWeek(anchor);
  const days = weekDays(anchor);
  const isCurrent = start === startOfWeek(today);
  const { openNew } = useTaskEditor();

  const { data: tasks = [], isPending, error, refetch } = useTasksInRange(start, addDays(start, 7));
  const byDay = groupByDay(tasks);
  const doneCount = tasks.filter((t) => t.completed_at).length;

  return (
    <div className="mx-auto max-w-6xl px-4 lg:px-8">
      <PageHeader
        eyebrow={isCurrent ? "Minggu ini" : "Minggu"}
        title={formatWeekRange(anchor)}
        actions={
          <PeriodNav
            isCurrent={isCurrent}
            todayLabel="Minggu ini"
            onPrev={() => setAnchor(addDays(start, -7))}
            onNext={() => setAnchor(addDays(start, 7))}
            onToday={() => setAnchor(today)}
            prevLabel="Minggu sebelumnya"
            nextLabel="Minggu berikutnya"
          />
        }
      >
        <CalendarTabs />
        <p className="mt-4 text-[13px] text-muted-foreground">
          {isPending ? "Memuat…" : tasks.length === 0 ? "Belum ada aktivitas minggu ini" : `${tasks.length} aktivitas · ${doneCount} selesai`}
        </p>
      </PageHeader>

      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          {/* Desktop: 7 kolom */}
          <div
            className={cn(
              "mt-6 hidden overflow-hidden rounded-2xl border border-border lg:grid lg:grid-cols-7",
              isPending && "opacity-60",
            )}
          >
            {days.map((key, i) => {
              const list = byDay.get(key) ?? [];
              const isToday = key === today;
              return (
                <div
                  key={key}
                  className={cn(
                    "group flex min-h-[26rem] flex-col border-border",
                    i > 0 && "border-l",
                    isToday && "bg-accent/40",
                  )}
                >
                  <div className="flex items-center justify-between px-3 pt-3 pb-2">
                    <Link href={`/today?d=${key}`} className="flex items-baseline gap-1.5 hover:underline">
                      <span className="text-[12px] text-muted-foreground">{WEEKDAY_SHORT[i]}</span>
                      <span
                        className={cn(
                          "tabular text-lg",
                          isToday && "flex size-7 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground",
                        )}
                      >
                        {dayOf(key)}
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => openNew({ date: key })}
                      className="rounded-full p-1 text-subtle-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-muted hover:text-foreground focus-visible:opacity-100"
                      aria-label={`Tambah aktivitas ${WEEKDAY_LONG[i]}`}
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <div
                    className="flex flex-1 cursor-pointer flex-col gap-1 px-2 pb-3"
                    onClick={() => openNew({ date: key })}
                  >
                    {list.map((task) => (
                      <TaskChip key={task.id} task={task} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ponsel: daftar per hari */}
          <div className={cn("mt-4 -mx-3 lg:hidden", isPending && "opacity-60")}>
            {days.map((key, i) => {
              const list = byDay.get(key) ?? [];
              const isToday = key === today;
              return (
                <section key={key} className="border-b border-border/70 py-3 last:border-b-0">
                  <div className="flex items-center justify-between px-3">
                    <Link href={`/today?d=${key}`} className="flex items-baseline gap-2">
                      <span className={cn("text-[15px] font-medium", isToday && "text-primary")}>
                        {WEEKDAY_LONG[i]}
                      </span>
                      <span className="tabular text-[13px] text-muted-foreground">{dayOf(key)}</span>
                      {isToday && (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] text-accent-foreground">
                          Hari ini
                        </span>
                      )}
                    </Link>
                    <button
                      type="button"
                      onClick={() => openNew({ date: key })}
                      className="rounded-full p-1.5 text-subtle-foreground hover:bg-muted hover:text-foreground"
                      aria-label={`Tambah aktivitas ${WEEKDAY_LONG[i]}`}
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                  {list.length > 0 ? (
                    <div className="mt-1">
                      {list.map((task) => (
                        <TaskItem key={task.id} task={task} compact />
                      ))}
                    </div>
                  ) : (
                    <p className="px-3 pt-1 text-[13px] text-subtle-foreground">Kosong</p>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
