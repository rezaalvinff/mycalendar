"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, ListSkeleton, PageHeader, PeriodNav, SectionTitle } from "@/components/page-header";
import { GoalEditor } from "@/components/goal-editor";
import { GoalItem } from "@/components/goal-item";
import { useDayParam } from "@/hooks/use-day-param";
import { goalPercent, sortGoals } from "@/lib/goal-utils";
import { useGoals } from "@/lib/queries";
import { diffDays, makeKey, todayKey, yearOf } from "@/lib/time";
import type { Goal } from "@/lib/types";

function yearTime(year: number, today: string): { value: string; sub: string } {
  const thisYear = yearOf(today);
  const start = makeKey(year, 1, 1);
  const length = diffDays(makeKey(year + 1, 1, 1), start);
  if (year < thisYear) return { value: "100%", sub: "Tahun sudah berakhir" };
  if (year > thisYear) return { value: "0%", sub: `${diffDays(start, today)} hari lagi` };
  const elapsed = diffDays(today, start) + 1;
  return { value: `${Math.floor((elapsed / length) * 100)}%`, sub: `${length - elapsed} hari tersisa` };
}

export function GoalsView() {
  const [anchor, setAnchor] = useDayParam();
  const today = todayKey();
  const year = yearOf(anchor);
  const isCurrent = year === yearOf(today);

  const { data = [], isPending, error, refetch } = useGoals(year);
  const [editor, setEditor] = useState<{ open: boolean; goal: Goal | null }>({ open: false, goal: null });

  const openNew = () => setEditor({ open: true, goal: null });
  const openEdit = (goal: Goal) => setEditor({ open: true, goal });

  const sorted = sortGoals(data);
  const active = sorted.filter((g) => !g.completed_at);
  const achieved = sorted.filter((g) => g.completed_at);
  const average = data.length ? Math.round(data.reduce((s, g) => s + goalPercent(g), 0) / data.length) : 0;
  const time = yearTime(year, today);

  return (
    <div className="mx-auto max-w-3xl px-4 lg:px-8">
      <PageHeader
        eyebrow={isCurrent ? "Goals tahun ini" : "Goals tahunan"}
        title={`Goals ${year}`}
        actions={
          <>
            <PeriodNav
              isCurrent={isCurrent}
              todayLabel="Tahun ini"
              onPrev={() => setAnchor(makeKey(year - 1, 1, 1))}
              onNext={() => setAnchor(makeKey(year + 1, 1, 1))}
              onToday={() => setAnchor(today)}
              prevLabel="Tahun sebelumnya"
              nextLabel="Tahun berikutnya"
            />
            <Button size="sm" className="ml-2 hidden lg:inline-flex" onClick={openNew}>
              <Plus /> Tambah goal
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-3 gap-x-4 border-y border-border py-5">
            {[
              {
                label: "Tercapai",
                value: isPending ? "–" : `${achieved.length}/${data.length}`,
                sub: data.length ? `${active.length} berjalan` : "belum ada",
              },
              { label: "Progres", value: isPending ? "–" : `${average}%`, sub: "rata-rata" },
              { label: "Tahun berjalan", value: time.value, sub: time.sub },
            ].map((s) => (
              <div key={s.label} className="min-w-0">
                <dt className="text-[13px] leading-snug text-muted-foreground">{s.label}</dt>
                <dd className="tabular mt-0.5 font-display text-2xl font-semibold tracking-tight">{s.value}</dd>
                <dd className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{s.sub}</dd>
              </div>
            ))}
          </dl>

          {isPending ? (
            <div className="-mx-3 mt-6">
              <ListSkeleton rows={3} />
            </div>
          ) : data.length === 0 ? (
            <EmptyState
              title={`Belum ada goal untuk ${year}`}
              description="Tulis hal besar yang ingin kamu capai — bisa sekali capai, atau terukur dengan angka seperti 24 buku."
              action={
                <Button onClick={openNew}>
                  <Plus /> Tambah goal
                </Button>
              }
            />
          ) : (
            <div className="-mx-3 mt-6 space-y-8 pb-6">
              <section>
                <SectionTitle>Berjalan</SectionTitle>
                <div className="mt-1">
                  {active.map((goal) => (
                    <GoalItem key={goal.id} goal={goal} onOpen={openEdit} />
                  ))}
                  {active.length === 0 && (
                    <p className="px-3 py-3 text-sm text-muted-foreground">Semua goal sudah tercapai. Luar biasa!</p>
                  )}
                  <button
                    type="button"
                    onClick={openNew}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                  >
                    <span className="flex size-[22px] items-center justify-center">
                      <Plus className="size-4" />
                    </span>
                    Tambah goal
                  </button>
                </div>
              </section>

              {achieved.length > 0 && (
                <section>
                  <SectionTitle>Tercapai</SectionTitle>
                  <div className="mt-1">
                    {achieved.map((goal) => (
                      <GoalItem key={goal.id} goal={goal} onOpen={openEdit} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}

      <GoalEditor
        open={editor.open}
        goal={editor.goal}
        year={year}
        onOpenChange={(open) => setEditor((e) => ({ ...e, open }))}
      />
    </div>
  );
}
