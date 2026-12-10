"use client";

import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CATEGORY_DOT } from "@/lib/constants";
import { formatAmount, parseAmount } from "@/lib/goal-utils";
import { useCategories, useCreateGoal, useDeleteGoal, useUpdateGoal } from "@/lib/queries";
import { todayKey, yearOf } from "@/lib/time";
import type { Goal, GoalInput } from "@/lib/types";
import { cn } from "@/lib/utils";

export function GoalEditor({
  open,
  goal,
  year,
  onOpenChange,
}: {
  open: boolean;
  /** null = goal baru */
  goal: Goal | null;
  /** tahun bawaan untuk goal baru */
  year: number;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <GoalForm key={goal?.id ?? `new-${year}`} goal={goal} year={year} onClose={() => onOpenChange(false)} />
      )}
    </Dialog>
  );
}

function GoalForm({ goal, year, onClose }: { goal: Goal | null; year: number; onClose: () => void }) {
  const isNew = goal === null;
  const { data: categories = [] } = useCategories();
  const createGoal = useCreateGoal();
  const updateGoal = useUpdateGoal();
  const deleteGoal = useDeleteGoal();

  const [title, setTitle] = useState(goal?.title ?? "");
  const [goalYear, setGoalYear] = useState(goal?.year ?? year);
  const [categoryId, setCategoryId] = useState(goal?.category_id ?? "none");
  const [measurable, setMeasurable] = useState(goal ? goal.target !== null : false);
  const [target, setTarget] = useState(goal?.target != null ? formatAmount(goal.target) : "");
  const [progress, setProgress] = useState(goal ? formatAmount(goal.progress) : "0");
  const [unit, setUnit] = useState(goal?.unit ?? "");
  const [notes, setNotes] = useState(goal?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const thisYear = yearOf(todayKey());
  const yearOptions = Array.from(
    new Set([thisYear - 1, thisYear, thisYear + 1, thisYear + 2, year, goalYear]),
  ).sort((a, b) => a - b);

  const saving = createGoal.isPending || updateGoal.isPending;

  async function save() {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Nama goal wajib diisi.");
      return;
    }
    let targetValue: number | null = null;
    let progressValue = goal?.progress ?? 0;
    if (measurable) {
      targetValue = parseAmount(target);
      if (targetValue === null || targetValue <= 0) {
        setError("Target harus berupa angka lebih dari 0.");
        return;
      }
      const p = parseAmount(progress || "0");
      if (p === null || p < 0) {
        setError("Progres harus berupa angka 0 atau lebih.");
        return;
      }
      progressValue = p;
    }
    setError(null);

    const input: GoalInput = {
      year: goalYear,
      title: cleanTitle,
      notes: notes.trim() || null,
      category_id: categoryId === "none" ? null : categoryId,
      target: targetValue,
      progress: progressValue,
      unit: measurable ? unit.trim() || null : null,
    };
    try {
      if (isNew) await createGoal.mutateAsync(input);
      else await updateGoal.mutateAsync({ id: goal.id, patch: input });
      onClose();
    } catch {
      // toast sudah ditampilkan oleh mutation
    }
  }

  return (
    <DialogContent aria-describedby={undefined} onOpenAutoFocus={(e) => !isNew && e.preventDefault()}>
      <DialogTitle className="sr-only">{isNew ? "Goal baru" : "Ubah goal"}</DialogTitle>
      <DialogDescription className="sr-only">Atur nama, target, kategori, dan catatan goal tahunan.</DialogDescription>
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-4 pb-4 sm:pt-6">
          <textarea
            autoFocus={isNew}
            rows={1}
            value={title}
            maxLength={120}
            enterKeyHint="done"
            placeholder="Apa yang ingin kamu capai?"
            aria-label="Nama goal"
            onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                save();
              }
            }}
            className="field-sizing-content min-h-9 w-full resize-none bg-transparent pr-6 font-display text-[22px] leading-snug font-medium tracking-tight outline-none placeholder:text-subtle-foreground"
          />

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="goal-year">Tahun</Label>
              <Select value={String(goalYear)} onValueChange={(v) => setGoalYear(Number(v))}>
                <SelectTrigger id="goal-year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal-category">Kategori</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger id="goal-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Tanpa kategori</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <span className={cn("size-2 shrink-0 rounded-full", CATEGORY_DOT[c.color])} />
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="rounded-xl border border-border">
            <label className="flex items-center justify-between gap-3 px-3.5 py-3">
              <span>
                <span className="block text-sm">Lacak dengan angka</span>
                <span className="block text-[12px] text-muted-foreground">
                  Mis. baca 24 buku, lari 500 km, menabung 10 juta.
                </span>
              </span>
              <Switch checked={measurable} onCheckedChange={setMeasurable} />
            </label>
            {measurable && (
              <div className="grid grid-cols-3 gap-2.5 border-t border-border px-3.5 pt-3 pb-3.5 animate-in fade-in-0">
                <div className="space-y-1.5">
                  <Label htmlFor="goal-progress">Saat ini</Label>
                  <Input
                    id="goal-progress"
                    inputMode="decimal"
                    value={progress}
                    onChange={(e) => setProgress(e.target.value)}
                    className="tabular"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="goal-target">Target</Label>
                  <Input
                    id="goal-target"
                    inputMode="decimal"
                    placeholder="24"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    className="tabular"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="goal-unit">Satuan</Label>
                  <Input
                    id="goal-unit"
                    placeholder="buku"
                    maxLength={20}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-notes">Catatan</Label>
            <Textarea
              id="goal-notes"
              value={notes}
              maxLength={2000}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Kenapa goal ini penting, langkah kecilnya, dll."
              className="min-h-20 max-h-48"
            />
          </div>

          {error && (
            <p className="text-[13px] text-destructive" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-border px-4 py-3">
          {!isNew && (
            <Button
              type="button"
              variant="destructive-ghost"
              size="icon"
              aria-label="Hapus goal"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 />
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={saving || !title.trim()}>
              {saving && <Loader2 className="animate-spin" />}
              {isNew ? "Tambah" : "Simpan"}
            </Button>
          </div>
        </div>
      </form>

      {goal && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogTitle>Hapus goal?</AlertDialogTitle>
            <AlertDialogDescription>“{goal.title}” akan dihapus permanen.</AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  deleteGoal.mutate(goal);
                  onClose();
                }}
              >
                Hapus
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </DialogContent>
  );
}
