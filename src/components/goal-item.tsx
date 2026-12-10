"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { CATEGORY_DOT } from "@/lib/constants";
import { formatAmount, goalPercent, isGoalDone } from "@/lib/goal-utils";
import { useCategoryMap, useUpdateGoal } from "@/lib/queries";
import { formatDayShort, keyOf } from "@/lib/time";
import type { Goal } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Lingkaran progres untuk goal terukur (22px, sama dengan tombol centang aktivitas). */
function ProgressRing({ percent, done }: { percent: number; done: boolean }) {
  if (done) {
    return (
      <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    );
  }
  const r = 9;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 22 22" className="size-[22px] shrink-0 -rotate-90" aria-hidden>
      <circle cx="11" cy="11" r={r} fill="none" strokeWidth="2" className="stroke-muted" />
      <circle
        cx="11"
        cy="11"
        r={r}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - percent / 100)}
        className="stroke-primary transition-[stroke-dashoffset] duration-500"
      />
    </svg>
  );
}

function GoalCheck({ goal }: { goal: Goal }) {
  const update = useUpdateGoal();
  const done = Boolean(goal.completed_at);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Tandai "${goal.title}" belum tercapai` : `Tandai "${goal.title}" tercapai`}
      onClick={(e) => {
        e.stopPropagation();
        update.mutate({ id: goal.id, patch: { completed_at: done ? null : new Date().toISOString() } });
      }}
      className={cn(
        "group/check relative flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-200 active:scale-90",
        done
          ? "border-primary bg-primary text-primary-foreground"
          : "border-subtle-foreground/70 hover:border-primary",
      )}
    >
      <span className="absolute -inset-2.5" aria-hidden />
      <Check
        className={cn(
          "size-3.5 transition-opacity",
          done ? "opacity-100" : "text-primary opacity-0 group-hover/check:opacity-40",
        )}
        strokeWidth={3}
      />
    </button>
  );
}

const STEP_DELAY = 450;

export function GoalItem({ goal, onOpen }: { goal: Goal; onOpen: (goal: Goal) => void }) {
  const categories = useCategoryMap();
  const update = useUpdateGoal();
  const category = goal.category_id ? categories.get(goal.category_id) : undefined;
  const measurable = goal.target !== null;

  // Klik +/- beruntun dikumpulkan dulu, lalu disimpan sekali.
  const [pending, setPending] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      flush.current?.();
    },
    [],
  );

  const progress = pending ?? goal.progress;
  const done = isGoalDone(goal, progress);
  const pct = goalPercent(goal, progress);

  function bump(delta: number) {
    const next = Math.max(0, Math.round((progress + delta) * 100) / 100);
    if (next === progress) return;
    setPending(next);
    if (timer.current) clearTimeout(timer.current);
    flush.current = () => {
      flush.current = null;
      update.mutate({ id: goal.id, patch: { progress: next } }, { onSettled: () => setPending(null) });
    };
    timer.current = setTimeout(() => {
      timer.current = null;
      flush.current?.();
    }, STEP_DELAY);
  }

  const meta: React.ReactNode[] = [];
  if (done && goal.completed_at) {
    meta.push(<span key="done">Tercapai {formatDayShort(keyOf(goal.completed_at), false)}</span>);
  }
  if (category) {
    meta.push(
      <span key="cat" className="inline-flex min-w-0 items-center gap-1.5">
        <span className={cn("size-1.5 shrink-0 rounded-full", CATEGORY_DOT[category.color])} />
        <span className="truncate">{category.name}</span>
      </span>,
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(goal)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(goal);
        }
      }}
      className="group flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60"
    >
      <span className="mt-px">
        {measurable ? <ProgressRing percent={pct} done={done} /> : <GoalCheck goal={goal} />}
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-[15px] leading-snug break-words transition-colors",
            done && !measurable && "text-muted-foreground line-through decoration-muted-foreground/50",
          )}
        >
          {goal.title}
        </p>

        {measurable && (
          <div className="mt-2 flex items-center gap-3">
            <div className="h-1.5 max-w-56 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="tabular shrink-0 text-[13px] text-muted-foreground">
              <span className="text-foreground">{formatAmount(progress)}</span> / {formatAmount(goal.target ?? 0)}
              {goal.unit ? ` ${goal.unit}` : ""}
            </span>
          </div>
        )}

        {meta.length > 0 && (
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground">
            {meta}
          </div>
        )}
        {goal.notes && <p className="mt-1 line-clamp-1 text-[13px] text-subtle-foreground">{goal.notes}</p>}
      </div>

      {measurable && (
        <div className="-my-1 flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => bump(-1)}
            disabled={progress <= 0}
            aria-label={`Kurangi progres "${goal.title}"`}
            className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <Minus className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => bump(1)}
            aria-label={`Tambah progres "${goal.title}"`}
            className="flex size-8 items-center justify-center rounded-full border border-border text-foreground transition-colors hover:border-primary/50 hover:bg-accent hover:text-accent-foreground active:scale-95"
          >
            <Plus className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
