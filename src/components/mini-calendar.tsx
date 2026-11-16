"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  WEEKDAY_SHORT,
  addMonths,
  dayOf,
  formatMonthYear,
  isSameMonth,
  monthGrid,
  startOfMonth,
  todayKey,
  type DayKey,
} from "@/lib/time";
import { cn } from "@/lib/utils";

export function MiniCalendar({
  value,
  onChange,
}: {
  value: DayKey;
  onChange: (key: DayKey) => void;
}) {
  const [month, setMonth] = useState(startOfMonth(value));
  const today = todayKey();

  return (
    <div className="select-none">
      <div className="mb-2 flex items-center justify-between">
        <span className="pl-1 text-sm font-medium">{formatMonthYear(month)}</span>
        <div className="flex">
          <button
            type="button"
            onClick={() => setMonth(addMonths(month, -1))}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Bulan sebelumnya"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setMonth(addMonths(month, 1))}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Bulan berikutnya"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-subtle-foreground">
        {WEEKDAY_SHORT.map((d) => (
          <span key={d} className="py-1">
            {d.slice(0, 2)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {monthGrid(month).map((key) => {
          const selected = key === value;
          const isToday = key === today;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key)}
              className={cn(
                "tabular mx-auto flex size-9 items-center justify-center rounded-full text-sm transition-colors",
                !isSameMonth(key, month) && "text-subtle-foreground",
                selected
                  ? "bg-primary text-primary-foreground"
                  : isToday
                    ? "font-semibold text-primary hover:bg-muted"
                    : "hover:bg-muted",
              )}
            >
              {dayOf(key)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
