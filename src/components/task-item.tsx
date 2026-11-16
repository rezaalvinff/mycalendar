"use client";

import { Bell, Check, Flag } from "lucide-react";
import { CATEGORY_DOT, PRIORITY_LABEL } from "@/lib/constants";
import { useCategoryMap, useToggleTask } from "@/lib/queries";
import { diffDays, formatDayShort, keyOf, relativeDayLabel, timeOf, todayKey, yearOf } from "@/lib/time";
import type { Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTaskEditor } from "./task-editor";

export function TaskCheck({ task, className }: { task: Task; className?: string }) {
  const toggle = useToggleTask();
  const done = Boolean(task.completed_at);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Tandai "${task.title}" belum selesai` : `Tandai "${task.title}" selesai`}
      onClick={(e) => {
        e.stopPropagation();
        toggle(task);
      }}
      className={cn(
        "group/check relative flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-[background-color,border-color,transform] duration-200 active:scale-90",
        done
          ? "border-primary bg-primary text-primary-foreground"
          : task.priority === "high"
            ? "border-prio-high/70 hover:border-prio-high"
            : "border-subtle-foreground/70 hover:border-primary",
        className,
      )}
    >
      {/* area sentuh lebih besar untuk jari */}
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

export function taskTimeLabel(task: Task): string | null {
  if (task.all_day) return null;
  const start = timeOf(task.start_at);
  return task.end_at ? `${start}–${timeOf(task.end_at)}` : start;
}

export function TaskItem({
  task,
  showDate = false,
  compact = false,
}: {
  task: Task;
  showDate?: boolean;
  compact?: boolean;
}) {
  const categories = useCategoryMap();
  const { openEdit } = useTaskEditor();
  const category = task.category_id ? categories.get(task.category_id) : undefined;
  const done = Boolean(task.completed_at);
  const time = taskTimeLabel(task);
  const dayKey = keyOf(task.start_at);
  const today = todayKey();

  const meta: React.ReactNode[] = [];
  if (showDate) {
    meta.push(
      <span key="date" className="tabular">
        {Math.abs(diffDays(dayKey, today)) <= 1
          ? relativeDayLabel(dayKey, today)
          : formatDayShort(dayKey, yearOf(dayKey) !== yearOf(today))}
      </span>,
    );
  }
  if (time) meta.push(<span key="time" className="tabular">{time}</span>);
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
      onClick={() => openEdit(task)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openEdit(task);
        }
      }}
      className={cn(
        "group flex w-full items-start gap-3 rounded-xl text-left outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60",
        compact ? "px-2 py-2" : "px-3 py-3",
      )}
    >
      <TaskCheck task={task} className="mt-px" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p
            className={cn(
              "min-w-0 flex-1 text-[15px] leading-snug break-words transition-colors",
              done && "text-muted-foreground line-through decoration-muted-foreground/50",
            )}
          >
            {task.title}
          </p>
          <span className="mt-0.5 flex shrink-0 items-center gap-1.5 text-subtle-foreground">
            {task.priority === "high" && !done && (
              <Flag className="size-3.5 text-prio-high" aria-label={`Prioritas ${PRIORITY_LABEL.high}`} />
            )}
            {task.reminders.length > 0 && !done && (
              <Bell className="size-3.5" aria-label="Ada pengingat" />
            )}
          </span>
        </div>
        {meta.length > 0 && (
          <div
            className={cn(
              "mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground",
              done && "text-subtle-foreground",
            )}
          >
            {meta}
          </div>
        )}
      </div>
    </div>
  );
}
