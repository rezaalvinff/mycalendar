"use client";

import Link from "next/link";
import { CalendarTabs, ErrorState, PageHeader, PeriodNav } from "@/components/page-header";
import { useDayParam } from "@/hooks/use-day-param";
import { useDayCounts } from "@/lib/queries";
import { percent } from "@/lib/task-utils";
import {
  MONTH_LONG,
  WEEKDAY_SHORT,
  dayOf,
  formatDayLong,
  isSameMonth,
  makeKey,
  monthGrid,
  todayKey,
  yearOf,
} from "@/lib/time";
import type { DayCount } from "@/lib/types";
import { cn } from "@/lib/utils";

function heatLevel(total: number): number {
  if (total === 0) return 0;
  if (total === 1) return 1;
  if (total === 2) return 2;
  if (total <= 4) return 3;
  return 4;
}

export function YearView() {
  const [anchor, setAnchor] = useDayParam();
  const today = todayKey();
  const year = yearOf(anchor);
  const isCurrent = year === yearOf(today);

  const { data = [], isPending, error, refetch } = useDayCounts(makeKey(year, 1, 1), makeKey(year + 1, 1, 1));
  const byDay = new Map<string, DayCount>(data.map((d) => [d.day, d]));

  const months = Array.from({ length: 12 }, (_, i) => {
    const key = makeKey(year, i + 1, 1);
    const days = data.filter((d) => isSameMonth(d.day, key));
    const total = days.reduce((s, d) => s + d.total, 0);
    const done = days.reduce((s, d) => s + d.done, 0);
    return { key, index: i, total, done };
  });

  const total = months.reduce((s, m) => s + m.total, 0);
  const done = months.reduce((s, m) => s + m.done, 0);
  const busiest = months.reduce((a, b) => (b.total > a.total ? b : a), months[0]);
  const activeDays = data.filter((d) => d.total > 0).length;

  return (
    <div className="mx-auto max-w-6xl px-4 lg:px-8">
      <PageHeader
        eyebrow={isCurrent ? "Tahun ini" : "Tahun"}
        title={String(year)}
        actions={
          <PeriodNav
            isCurrent={isCurrent}
            todayLabel="Tahun ini"
            onPrev={() => setAnchor(makeKey(year - 1, 1, 1))}
            onNext={() => setAnchor(makeKey(year + 1, 1, 1))}
            onToday={() => setAnchor(today)}
            prevLabel="Tahun sebelumnya"
            nextLabel="Tahun berikutnya"
          />
        }
      >
        <CalendarTabs />
      </PageHeader>

      {error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-border py-5 sm:grid-cols-4">
            {[
              { label: "Aktivitas", value: isPending ? "–" : total.toLocaleString("id-ID") },
              { label: "Selesai", value: isPending ? "–" : `${percent(done, total)}%` },
              { label: "Hari aktif", value: isPending ? "–" : activeDays.toLocaleString("id-ID") },
              {
                label: "Bulan tersibuk",
                value: isPending || total === 0 ? "–" : MONTH_LONG[busiest.index],
              },
            ].map((s) => (
              <div key={s.label}>
                <dt className="text-[13px] text-muted-foreground">{s.label}</dt>
                <dd className="tabular mt-0.5 font-display font-semibold tracking-tight text-2xl">{s.value}</dd>
              </div>
            ))}
          </dl>

          <div
            className={cn(
              "mt-8 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-10",
              isPending && "opacity-60",
            )}
          >
            {months.map((m) => (
              <Link
                key={m.key}
                href={`/month?d=${m.key}`}
                className="group rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30"
              >
                <div className="flex items-baseline justify-between">
                  <h2
                    className={cn(
                      "text-[15px] font-medium transition-colors group-hover:text-primary",
                      isCurrent && m.index + 1 === Number(today.slice(5, 7)) && "text-primary",
                    )}
                  >
                    {MONTH_LONG[m.index]}
                  </h2>
                  <span className="tabular text-[12px] text-muted-foreground">
                    {m.total > 0 ? `${m.done}/${m.total}` : ""}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-7 gap-[3px]">
                  {WEEKDAY_SHORT.map((d) => (
                    <span key={d} className="text-center text-[9px] text-subtle-foreground">
                      {d[0]}
                    </span>
                  ))}
                  {monthGrid(m.key).map((key) => {
                    if (!isSameMonth(key, m.key)) return <span key={key} />;
                    const count = byDay.get(key);
                    const level = heatLevel(count?.total ?? 0);
                    return (
                      <span
                        key={key}
                        title={`${formatDayLong(key)}${count ? ` · ${count.total} aktivitas` : ""}`}
                        className={cn(
                          "aspect-square rounded-[3px]",
                          key === today && "ring-1 ring-foreground ring-offset-1 ring-offset-background",
                        )}
                        style={{ backgroundColor: `var(--heat-${level})` }}
                      >
                        <span className="sr-only">{dayOf(key)}</span>
                      </span>
                    );
                  })}
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-8 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
            Sedikit
            {[0, 1, 2, 3, 4].map((l) => (
              <span key={l} className="size-2.5 rounded-[3px]" style={{ backgroundColor: `var(--heat-${l})` }} />
            ))}
            Banyak
          </div>
        </>
      )}
    </div>
  );
}
