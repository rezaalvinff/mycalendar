"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { GoalEditor } from "@/components/goal-editor";
import { GoalItem } from "@/components/goal-item";
import { TaskItem } from "@/components/task-item";
import { useTaskEditor } from "@/components/task-editor";
import { CATEGORY_DOT } from "@/lib/constants";
import {
  useCategories,
  useDayCounts,
  useGoals,
  useOverdueTasks,
  useProfile,
  useTasksInRange,
  useUpcomingTasks,
} from "@/lib/queries";
import { percent } from "@/lib/task-utils";
import { sortGoals } from "@/lib/goal-utils";
import type { Goal } from "@/lib/types";
import {
  WEEKDAY_SHORT,
  addDays,
  addMonths,
  currentHour,
  yearOf,
  formatDayLong,
  formatMonthYear,
  startOfMonth,
  startOfWeek,
  todayKey,
  weekDays,
} from "@/lib/time";
import { cn } from "@/lib/utils";

function greeting(): string {
  const h = currentHour();
  if (h >= 4 && h < 11) return "Selamat pagi";
  if (h >= 11 && h < 15) return "Selamat siang";
  if (h >= 15 && h < 18) return "Selamat sore";
  return "Selamat malam";
}

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div>
      <p className="text-[13px] text-muted-foreground">{label}</p>
      <p className="tabular mt-1 font-display font-semibold tracking-tight text-[32px] leading-none">{value}</p>
      {sub && <p className="mt-1.5 text-[13px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function OverviewView() {
  const today = todayKey();
  const { data: profile } = useProfile();
  const { openNew } = useTaskEditor();

  const todayTasks = useTasksInRange(today, addDays(today, 1));
  const upcoming = useUpcomingTasks(4);
  const overdue = useOverdueTasks();

  const weekStart = startOfWeek(today);
  const week = useDayCounts(weekStart, addDays(weekStart, 7));
  const monthStart = startOfMonth(today);
  const month = useTasksInRange(monthStart, addMonths(monthStart, 1));
  const { data: categories = [] } = useCategories();
  const year = yearOf(today);
  const goals = useGoals(year);
  const [goalEditor, setGoalEditor] = useState<{ open: boolean; goal: Goal | null }>({ open: false, goal: null });

  const todayList = todayTasks.data ?? [];
  const todayDone = todayList.filter((t) => t.completed_at).length;

  const weekCounts = new Map((week.data ?? []).map((d) => [d.day, d]));
  const weekTotal = (week.data ?? []).reduce((s, d) => s + d.total, 0);
  const weekDone = (week.data ?? []).reduce((s, d) => s + d.done, 0);
  const maxDay = Math.max(1, ...(week.data ?? []).map((d) => d.total));

  const monthList = month.data ?? [];
  const monthDone = monthList.filter((t) => t.completed_at).length;
  const byCategory = [
    ...categories.map((c) => ({
      id: c.id,
      name: c.name,
      dot: CATEGORY_DOT[c.color],
      total: monthList.filter((t) => t.category_id === c.id).length,
      done: monthList.filter((t) => t.category_id === c.id && t.completed_at).length,
    })),
    {
      id: "none",
      name: "Tanpa kategori",
      dot: "bg-subtle-foreground/50",
      total: monthList.filter((t) => !t.category_id).length,
      done: monthList.filter((t) => !t.category_id && t.completed_at).length,
    },
  ]
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
  const maxCat = Math.max(1, ...byCategory.map((c) => c.total));

  const name = profile?.display_name?.trim();
  const overdueList = overdue.data ?? [];
  const upcomingList = upcoming.data ?? [];
  const goalList = goals.data ?? [];
  const activeGoals = sortGoals(goalList).filter((g) => !g.completed_at);
  const achievedGoals = goalList.length - activeGoals.length;

  return (
    <div className="mx-auto max-w-5xl px-4 lg:px-8">
      <PageHeader eyebrow={formatDayLong(today)} title={name ? `${greeting()}, ${name}` : greeting()} />

      {/* Ringkasan angka */}
      <div className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 border-y border-border py-6 lg:grid-cols-4">
        <Stat
          label="Hari ini"
          value={todayTasks.isPending ? "–" : `${todayDone}/${todayList.length}`}
          sub={todayList.length ? `${percent(todayDone, todayList.length)}% selesai` : "Belum ada rencana"}
        />
        <Stat
          label="Minggu ini"
          value={week.isPending ? "–" : `${percent(weekDone, weekTotal)}%`}
          sub={`${weekDone} dari ${weekTotal} selesai`}
        />
        <Stat
          label={formatMonthYear(today).split(" ")[0]}
          value={month.isPending ? "–" : monthList.length}
          sub={`${monthDone} selesai`}
        />
        <Stat
          label="Terlewat"
          value={overdue.isPending ? "–" : overdueList.length}
          sub={
            overdueList.length > 0 ? (
              <Link href="/today" className="text-primary hover:underline">
                Tinjau sekarang
              </Link>
            ) : (
              "Semua terkendali"
            )
          }
        />
      </div>

      <div className="mt-10 grid gap-x-12 gap-y-12 lg:grid-cols-[1.2fr_1fr]">
        {/* Kiri: daftar */}
        <div className="-mx-3 space-y-10">
          <section>
            <SectionTitle
              action={
                <Link href="/today" className="inline-flex items-center gap-1 text-[13px] text-primary hover:underline">
                  Hari ini <ArrowRight className="size-3.5" />
                </Link>
              }
            >
              Berikutnya
            </SectionTitle>
            {upcoming.isPending ? (
              <p className="px-3 py-4 text-sm text-subtle-foreground">Memuat…</p>
            ) : upcomingList.length === 0 ? (
              <div className="flex items-center justify-between gap-3 px-3 py-4">
                <p className="text-sm text-muted-foreground">Tidak ada aktivitas mendatang.</p>
                <Button variant="outline" size="sm" onClick={() => openNew()}>
                  <Plus /> Tambah
                </Button>
              </div>
            ) : (
              <div className="mt-1">
                {upcomingList.map((task) => (
                  <TaskItem key={task.id} task={task} showDate />
                ))}
              </div>
            )}
          </section>

          {overdueList.length > 0 && (
            <section>
              <SectionTitle>Terlewat</SectionTitle>
              <div className="mt-1">
                {overdueList.slice(0, 3).map((task) => (
                  <TaskItem key={task.id} task={task} showDate />
                ))}
              </div>
              {overdueList.length > 3 && (
                <Link href="/today" className="block px-3 pt-1 text-[13px] text-muted-foreground hover:text-foreground">
                  +{overdueList.length - 3} lainnya
                </Link>
              )}
            </section>
          )}

          <section>
            <SectionTitle
              action={
                <Link href="/goals" className="inline-flex items-center gap-1 text-[13px] text-primary hover:underline">
                  {goalList.length > 0 ? `${achievedGoals}/${goalList.length} tercapai` : "Goals"}
                  <ArrowRight className="size-3.5" />
                </Link>
              }
            >
              Goals {year}
            </SectionTitle>
            {goals.isPending ? (
              <p className="px-3 py-4 text-sm text-subtle-foreground">Memuat…</p>
            ) : goals.error ? (
              <p className="px-3 py-4 text-sm text-muted-foreground">Goals belum bisa dimuat.</p>
            ) : activeGoals.length === 0 ? (
              <div className="flex items-center justify-between gap-3 px-3 py-4">
                <p className="text-sm text-muted-foreground">
                  {goalList.length > 0 ? "Semua goal tahun ini tercapai." : "Belum ada goal tahun ini."}
                </p>
                <Button variant="outline" size="sm" onClick={() => setGoalEditor({ open: true, goal: null })}>
                  <Plus /> Goal
                </Button>
              </div>
            ) : (
              <div className="mt-1">
                {activeGoals.slice(0, 3).map((goal) => (
                  <GoalItem key={goal.id} goal={goal} onOpen={(g) => setGoalEditor({ open: true, goal: g })} />
                ))}
                {activeGoals.length > 3 && (
                  <Link href="/goals" className="block px-3 pt-1 text-[13px] text-muted-foreground hover:text-foreground">
                    +{activeGoals.length - 3} goal lainnya
                  </Link>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Kanan: grafik */}
        <div className="space-y-12">
          <section>
            <div className="flex items-baseline justify-between">
              <h2 className="text-[13px] font-medium tracking-wide text-muted-foreground uppercase">Minggu ini</h2>
              <Link href="/week" className="text-[13px] text-primary hover:underline">
                Lihat minggu
              </Link>
            </div>
            <div className="mt-5 flex items-end gap-2.5" role="img" aria-label="Grafik aktivitas minggu ini">
              {weekDays(today).map((key, i) => {
                const c = weekCounts.get(key);
                const total = c?.total ?? 0;
                const done = c?.done ?? 0;
                const h = total === 0 ? 0 : Math.max(8, (total / maxDay) * 100);
                return (
                  <Link
                    key={key}
                    href={`/today?d=${key}`}
                    className="group flex flex-1 flex-col items-center gap-2"
                    title={`${total} aktivitas, ${done} selesai`}
                  >
                    <div className="flex h-28 w-full max-w-9 items-end">
                      <div
                        className="relative w-full overflow-hidden rounded-md bg-foreground/10 transition-[height] duration-500"
                        style={{ height: total === 0 ? "4px" : `${h}%` }}
                      >
                        <div
                          className="absolute inset-x-0 bottom-0 bg-primary/85 transition-[height] duration-500"
                          style={{ height: `${percent(done, total)}%` }}
                        />
                      </div>
                    </div>
                    <span
                      className={cn(
                        "text-[11px] text-muted-foreground",
                        key === today && "font-semibold text-foreground",
                      )}
                    >
                      {WEEKDAY_SHORT[i]}
                    </span>
                  </Link>
                );
              })}
            </div>
            <p className="mt-3 flex items-center gap-4 text-[12px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-primary/85" /> Selesai
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-sm bg-foreground/10" /> Direncanakan
              </span>
            </p>
          </section>

          <section>
            <h2 className="text-[13px] font-medium tracking-wide text-muted-foreground uppercase">
              {formatMonthYear(today)} · per kategori
            </h2>
            {byCategory.length === 0 ? (
              <p className="mt-4 text-sm text-subtle-foreground">Belum ada aktivitas bulan ini.</p>
            ) : (
              <ul className="mt-4 space-y-3.5">
                {byCategory.map((c) => (
                  <li key={c.id}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className={cn("size-2 shrink-0 rounded-full", c.dot)} />
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="tabular text-[13px] text-muted-foreground">
                        {c.done}/{c.total}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="relative h-full overflow-hidden rounded-full bg-foreground/15 transition-[width] duration-500"
                        style={{ width: `${(c.total / maxCat) * 100}%` }}
                      >
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-primary"
                          style={{ width: `${percent(c.done, c.total)}%` }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <GoalEditor
        open={goalEditor.open}
        goal={goalEditor.goal}
        year={year}
        onOpenChange={(open) => setGoalEditor((e) => ({ ...e, open }))}
      />
    </div>
  );
}
