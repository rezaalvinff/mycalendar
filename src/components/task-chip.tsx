"use client";

import { CATEGORY_BAR } from "@/lib/constants";
import { useCategoryMap } from "@/lib/queries";
import { timeOf } from "@/lib/time";
import type { Task } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTaskEditor } from "./task-editor";

/** Representasi ringkas aktivitas di grid kalender. */
export function TaskChip({ task, className }: { task: Task; className?: string }) {
  const categories = useCategoryMap();
  const { openEdit } = useTaskEditor();
  const category = task.category_id ? categories.get(task.category_id) : undefined;
  const done = Boolean(task.completed_at);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openEdit(task);
      }}
      title={task.title}
      className={cn(
        "flex w-full min-w-0 items-baseline gap-1.5 rounded-md border-l-2 bg-muted/70 py-1 pr-1.5 pl-2 text-left text-[12px] leading-tight transition-colors hover:bg-muted",
        category ? CATEGORY_BAR[category.color] : "border-l-subtle-foreground/40",
        done && "opacity-55",
        className,
      )}
    >
      {!task.all_day && <span className="tabular shrink-0 text-muted-foreground">{timeOf(task.start_at)}</span>}
      <span className={cn("truncate", done && "line-through")}>{task.title}</span>
    </button>
  );
}
