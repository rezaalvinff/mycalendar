"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  ListSkeleton,
  PageHeader,
  PeriodNav,
  SectionTitle,
} from "@/components/page-header";
import { ProgressBar } from "@/components/progress";
import { TaskItem } from "@/components/task-item";
import { useTaskEditor } from "@/components/task-editor";
import { useDayParam } from "@/hooks/use-day-param";
import { useOverdueTasks, useTasksInRange } from "@/lib/queries";
import { sortTasks, percent } from "@/lib/task-utils";
import {
  WEEKDAY_LONG,
  addDays,
  diffDays,
  formatDayLong,
  todayKey,
  weekdayIndex,
  yearOf,
} from "@/lib/time";
import { cn } from "@/lib/utils";

export function DayView() {
  const [day, setDay] = useDayParam();
  const today = todayKey();
  const isToday = day === today;
  const { openNew } = useTaskEditor();
  const [showDone, setShowDone] = useState(true);

  const { data: tasks, isPending, error, refetch } = useTasksInRange(day, addDays(day, 1));
  const overdue = useOverdueTasks(isToday);

  const sorted = sortTasks(tasks ?? []);
  const open = sorted.filter((t) => !t.completed_at);
  const done = sorted.filter((t) => t.completed_at);
  const overdueTasks = isToday ? (overdue.data ?? []) : [];

  const diff = diffDays(day, today);
  const eyebrow =
    diff === 0
      ? "Hari ini"
      : diff === 1
        ? "Besok"
        : diff === -1
          ? "Kemarin"
          : yearOf(day) !== yearOf(today)
            ? String(yearOf(day))
            : WEEKDAY_LONG[weekdayIndex(day)];

  return (
    <div className="mx-auto max-w-2xl px-4 lg:px-8">
      <PageHeader
        eyebrow={eyebrow}
        title={formatDayLong(day, false)}
        actions={
          <PeriodNav
            isCurrent={isToday}
            onPrev={() => setDay(addDays(day, -1))}
            onNext={() => setDay(addDays(day, 1))}
            onToday={() => setDay(today)}
            prevLabel="Hari sebelumnya"
            nextLabel="Hari berikutnya"
          />
        }
      >
        {sorted.length > 0 && (
          <div className="mt-5 flex items-center gap-3">
            <ProgressBar value={percent(done.length, sorted.length)} className="flex-1" />
            <span className="tabular shrink-0 text-[13px] text-muted-foreground">
              {done.length}/{sorted.length} selesai
            </span>
          </div>
        )}
      </PageHeader>

      <div className="mt-6 -mx-3 lg:mt-8">
        {overdueTasks.length > 0 && (
          <section className="mb-6 animate-fade-up">
            <SectionTitle>Terlewat</SectionTitle>
            <div className="mt-1">
              {overdueTasks.map((task) => (
                <TaskItem key={task.id} task={task} showDate />
              ))}
            </div>
          </section>
        )}

        {isPending ? (
          <ListSkeleton />
        ) : error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : sorted.length === 0 ? (
          <EmptyState
            title={isToday ? "Hari ini masih lapang" : "Belum ada aktivitas"}
            description={
              isToday
                ? "Tambahkan hal yang ingin kamu selesaikan hari ini."
                : `Tidak ada aktivitas pada ${formatDayLong(day)}.`
            }
            action={
              <Button onClick={() => openNew({ date: day })}>
                <Plus /> Tambah aktivitas
              </Button>
            }
          />
        ) : (
          <>
            {overdueTasks.length > 0 && open.length > 0 && <SectionTitle>Jadwal</SectionTitle>}
            <div className="mt-1 animate-fade-up">
              {open.map((task) => (
                <TaskItem key={task.id} task={task} />
              ))}
            </div>
            <button
              type="button"
              onClick={() => openNew({ date: day })}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[15px] text-subtle-foreground transition-colors hover:bg-muted/60 hover:text-muted-foreground"
            >
              <Plus className="size-[22px] p-0.5" />
              Tambah aktivitas
            </button>

            {done.length > 0 && (
              <section className="mt-6">
                <button
                  type="button"
                  onClick={() => setShowDone((v) => !v)}
                  className="flex w-full items-center gap-1.5 px-3 text-[13px] font-medium tracking-wide text-muted-foreground uppercase"
                  aria-expanded={showDone}
                >
                  Selesai · {done.length}
                  <ChevronDown className={cn("size-4 transition-transform", !showDone && "-rotate-90")} />
                </button>
                {showDone && (
                  <div className="mt-1 animate-fade-up">
                    {done.map((task) => (
                      <TaskItem key={task.id} task={task} />
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
