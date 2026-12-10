"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  Bell,
  CalendarDays,
  Check,
  Clock,
  Flag,
  Loader2,
  NotebookPen,
  Tag,
  Trash2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
import { MiniCalendar } from "@/components/mini-calendar";
import { TimeField } from "@/components/time-field";
import { CATEGORY_DOT, PRIORITY_LABEL, PRIORITY_OPTIONS, REMINDER_OPTIONS } from "@/lib/constants";
import { parseQuickAdd } from "@/lib/parse";
import {
  useCategories,
  useCreateTask,
  useDeleteTask,
  useProfile,
  useUpdateTask,
} from "@/lib/queries";
import {
  addDays,
  addMinutesToTime,
  combine,
  currentHour,
  keyOf,
  relativeDayLabel,
  startOfDay,
  timeOf,
  todayKey,
  type DayKey,
} from "@/lib/time";
import type { Priority, ReminderOffset, Task, TaskInput } from "@/lib/types";
import { cn } from "@/lib/utils";

// ------------------------------------------------------------------
// Context
// ------------------------------------------------------------------

interface NewTaskDefaults {
  date?: DayKey;
  time?: string;
}

interface EditorContextValue {
  openNew: (defaults?: NewTaskDefaults) => void;
  openEdit: (task: Task) => void;
}

const EditorContext = createContext<EditorContextValue | null>(null);

export function useTaskEditor(): EditorContextValue {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error("useTaskEditor must be used inside TaskEditorProvider");
  return ctx;
}

type EditorState =
  | { open: false; key: number }
  | { open: true; key: number; task: Task | null; defaults: NewTaskDefaults };

export function TaskEditorProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<EditorState>({ open: false, key: 0 });

  const openNew = useCallback(
    (defaults: NewTaskDefaults = {}) =>
      setState((s) => ({ open: true, key: s.key + 1, task: null, defaults })),
    [],
  );
  const openEdit = useCallback(
    (task: Task) => setState((s) => ({ open: true, key: s.key + 1, task, defaults: {} })),
    [],
  );
  const value = useMemo(() => ({ openNew, openEdit }), [openNew, openEdit]);

  return (
    <EditorContext.Provider value={value}>
      {children}
      <Dialog
        open={state.open}
        onOpenChange={(open) => {
          if (!open) setState((s) => ({ open: false, key: s.key }));
        }}
      >
        {state.open && (
          <TaskEditorDialog
            key={state.key}
            task={state.task}
            defaults={state.defaults}
            onClose={() => setState((s) => ({ open: false, key: s.key }))}
          />
        )}
      </Dialog>
    </EditorContext.Provider>
  );
}

// ------------------------------------------------------------------
// Dialog
// ------------------------------------------------------------------

function defaultStartTime(date: DayKey): string {
  if (date === todayKey()) {
    const next = Math.min(currentHour() + 1, 23);
    return `${String(next).padStart(2, "0")}:00`;
  }
  return "09:00";
}

function Chip({
  icon: Icon,
  children,
  active,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30",
        active
          ? "border-transparent bg-accent text-accent-foreground"
          : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
        className,
      )}
      {...props}
    >
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{children}</span>
    </button>
  );
}

function OptionRow({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted",
        selected && "text-foreground",
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2.5">{children}</span>
      {selected && <Check className="size-4 shrink-0 text-primary" />}
    </button>
  );
}

function TaskEditorDialog({
  task,
  defaults,
  onClose,
}: {
  task: Task | null;
  defaults: NewTaskDefaults;
  onClose: () => void;
}) {
  const isNew = task === null;
  const { data: categories = [] } = useCategories();
  const { data: profile } = useProfile();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  const initialDate = task ? keyOf(task.start_at) : (defaults.date ?? todayKey());
  const [title, setTitle] = useState(task?.title ?? "");
  const [date, setDate] = useState<DayKey>(initialDate);
  const [allDay, setAllDay] = useState(task ? task.all_day : !defaults.time);
  const [start, setStart] = useState(
    task && !task.all_day ? timeOf(task.start_at) : (defaults.time ?? defaultStartTime(initialDate)),
  );
  const [end, setEnd] = useState(task?.end_at && !task.all_day ? timeOf(task.end_at) : "");
  const [categoryId, setCategoryId] = useState<string | null>(task?.category_id ?? null);
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [reminders, setReminders] = useState<ReminderOffset[]>(
    task?.reminders ?? (defaults.time ? (profile?.default_reminders ?? [15]) : []),
  );
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [showNotes, setShowNotes] = useState(Boolean(task?.notes));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Penanda: apakah pengguna sudah mengatur sendiri (agar parser tidak menimpa)
  const [touched, setTouched] = useState({
    date: Boolean(defaults.date),
    time: Boolean(defaults.time),
    reminders: false,
  });
  const touch = (key: keyof typeof touched) => setTouched((t) => ({ ...t, [key]: true }));
  const [popover, setPopover] = useState<null | "date" | "time" | "category" | "priority" | "reminder">(null);

  const parsed = useMemo(
    () => (isNew && title.trim() ? parseQuickAdd(title) : null),
    [isNew, title],
  );
  const autoDate = parsed?.date && !touched.date ? parsed.date : null;
  const autoTime = parsed?.start && !touched.time ? parsed : null;

  const effDate = autoDate ?? date;
  const effAllDay = autoTime ? false : allDay;
  const effStart = autoTime?.start ?? start;
  const effEnd = autoTime ? (autoTime.end ?? "") : end;
  const effReminders =
    autoTime && !touched.reminders && reminders.length === 0 && isNew
      ? (profile?.default_reminders ?? [15])
      : reminders;
  const finalTitle = (parsed && (autoDate || autoTime) ? parsed.title : title).trim();

  const category = categories.find((c) => c.id === categoryId);
  const saving = createTask.isPending || updateTask.isPending;

  function freezeAuto() {
    // Ambil alih nilai hasil parser sebelum pengguna mengubah manual.
    if (parsed && (autoDate || autoTime)) setTitle(parsed.title);
    if (autoDate) setDate(autoDate);
    if (autoTime) {
      setAllDay(false);
      setStart(autoTime.start!);
      setEnd(autoTime.end ?? "");
      if (!touched.reminders && reminders.length === 0) setReminders(effReminders);
    }
  }

  function setTimed(timed: boolean) {
    freezeAuto();
    touch("time");
    setAllDay(!timed);
    if (timed && !touched.reminders && reminders.length === 0 && isNew) {
      setReminders(profile?.default_reminders ?? [15]);
    }
  }

  async function save() {
    setError(null);
    if (!finalTitle) {
      setError("Tulis nama aktivitas terlebih dahulu.");
      return;
    }
    if (!effAllDay && effEnd && effEnd <= effStart) {
      setError("Jam selesai harus setelah jam mulai.");
      return;
    }

    const input: TaskInput = {
      title: finalTitle.slice(0, 200),
      notes: notes.trim() ? notes.trim().slice(0, 5000) : null,
      category_id: categoryId,
      priority,
      all_day: effAllDay,
      start_at: effAllDay ? startOfDay(effDate).toISOString() : combine(effDate, effStart),
      end_at: !effAllDay && effEnd ? combine(effDate, effEnd) : null,
      reminders: [...new Set(effReminders)].sort((a, b) => a - b),
    };

    try {
      if (isNew) {
        await createTask.mutateAsync(input);
      } else {
        await updateTask.mutateAsync({ id: task.id, patch: input });
      }
      onClose();
    } catch {
      // toast sudah ditampilkan oleh mutation
    }
  }

  const today = todayKey();
  const reminderLabel =
    effReminders.length === 0
      ? "Tanpa pengingat"
      : effReminders.length === 1
        ? REMINDER_OPTIONS.find((r) => r.value === effReminders[0])?.short
        : `${effReminders.length} pengingat`;

  return (
    <DialogContent
      aria-describedby={undefined}
      onOpenAutoFocus={(e) => {
        if (!isNew) e.preventDefault();
      }}
    >
      <DialogTitle className="sr-only">{isNew ? "Aktivitas baru" : "Ubah aktivitas"}</DialogTitle>
      <DialogDescription className="sr-only">
        Atur nama, tanggal, jam, kategori, prioritas, dan pengingat aktivitas.
      </DialogDescription>
      <form
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-2 sm:pt-6">
          <div className="flex items-start gap-3">
            {!isNew && task && (
              <button
                type="button"
                role="checkbox"
                aria-checked={Boolean(task.completed_at)}
                aria-label="Selesai"
                onClick={() =>
                  updateTask.mutate(
                    {
                      id: task.id,
                      patch: { completed_at: task.completed_at ? null : new Date().toISOString() },
                    },
                    { onSuccess: onClose },
                  )
                }
                className={cn(
                  "mt-1.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors",
                  task.completed_at
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-subtle-foreground/70 hover:border-primary",
                )}
              >
                {task.completed_at && <Check className="size-3.5" strokeWidth={3} />}
              </button>
            )}
            <textarea
              autoFocus={isNew}
              rows={1}
              value={title}
              maxLength={200}
              enterKeyHint="done"
              placeholder="Apa yang ingin kamu lakukan?"
              onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  save();
                }
              }}
              className="field-sizing-content min-h-9 w-full resize-none bg-transparent pr-6 font-display font-medium tracking-tight text-[22px] leading-snug outline-none placeholder:text-subtle-foreground"
            />
          </div>

          {isNew && (autoDate || autoTime) && (
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-primary animate-in fade-in-0">
              <Sparkles className="size-3.5" />
              Disimpan sebagai “{finalTitle || "…"}”
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            {/* Tanggal */}
            <Popover open={popover === "date"} onOpenChange={(o) => setPopover(o ? "date" : null)}>
              <PopoverTrigger asChild>
                <Chip icon={CalendarDays} active>
                  {relativeDayLabel(effDate, today)}
                </Chip>
              </PopoverTrigger>
              <PopoverContent className="w-[18.5rem]">
                <div className="mb-3 flex gap-1.5">
                  {[
                    { label: "Hari ini", key: today },
                    { label: "Besok", key: addDays(today, 1) },
                    { label: "Lusa", key: addDays(today, 2) },
                  ].map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => {
                        freezeAuto();
                        touch("date");
                        setDate(q.key);
                        setPopover(null);
                      }}
                      className={cn(
                        "flex-1 rounded-lg border px-2 py-1.5 text-[13px] transition-colors hover:bg-muted",
                        effDate === q.key ? "border-primary/40 bg-accent text-accent-foreground" : "border-border",
                      )}
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
                <MiniCalendar
                  value={effDate}
                  onChange={(key) => {
                    freezeAuto();
                    touch("date");
                    setDate(key);
                    setPopover(null);
                  }}
                />
              </PopoverContent>
            </Popover>

            {/* Jam */}
            <Popover open={popover === "time"} onOpenChange={(o) => setPopover(o ? "time" : null)}>
              <PopoverTrigger asChild>
                <Chip icon={Clock} active={!effAllDay}>
                  {effAllDay ? "Tanpa jam" : effEnd ? `${effStart}–${effEnd}` : effStart}
                </Chip>
              </PopoverTrigger>
              <PopoverContent className="w-72 space-y-3">
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span>Atur jam</span>
                  <Switch checked={!effAllDay} onCheckedChange={setTimed} />
                </label>
                {!effAllDay && (
                  <>
                    <div className="flex items-end gap-2">
                      <div className="space-y-1">
                        <span className="text-[12px] text-muted-foreground">Mulai</span>
                        <TimeField
                          aria-label="Jam mulai"
                          value={effStart}
                          onChange={(v) => {
                            freezeAuto();
                            touch("time");
                            setStart(v);
                          }}
                        />
                      </div>
                      <span className="pb-2.5 text-muted-foreground">–</span>
                      <div className="space-y-1">
                        <span className="text-[12px] text-muted-foreground">Selesai</span>
                        <TimeField
                          aria-label="Jam selesai"
                          allowEmpty
                          placeholder="opsional"
                          className="w-[5.5rem]"
                          value={effEnd}
                          onChange={(v) => {
                            freezeAuto();
                            touch("time");
                            setEnd(v);
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[30, 60, 90, 120].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => {
                            freezeAuto();
                            touch("time");
                            setEnd(addMinutesToTime(effStart, mins));
                          }}
                          className="rounded-full border border-border px-2.5 py-1 text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          {mins < 60 ? `${mins} mnt` : `${mins / 60} jam`}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <p className="text-[12px] text-subtle-foreground">Waktu dalam WIB (Asia/Jakarta), format 24 jam.</p>
              </PopoverContent>
            </Popover>

            {/* Kategori */}
            <Popover open={popover === "category"} onOpenChange={(o) => setPopover(o ? "category" : null)}>
              <PopoverTrigger asChild>
                <Chip icon={Tag} active={Boolean(category)}>
                  {category ? (
                    <span className="inline-flex items-center gap-1.5">
                      <span className={cn("size-1.5 rounded-full", CATEGORY_DOT[category.color])} />
                      {category.name}
                    </span>
                  ) : (
                    "Kategori"
                  )}
                </Chip>
              </PopoverTrigger>
              <PopoverContent className="w-60 p-1.5">
                <OptionRow
                  selected={categoryId === null}
                  onClick={() => {
                    setCategoryId(null);
                    setPopover(null);
                  }}
                >
                  <span className="size-2 rounded-full border border-subtle-foreground" />
                  Tanpa kategori
                </OptionRow>
                {categories.map((c) => (
                  <OptionRow
                    key={c.id}
                    selected={categoryId === c.id}
                    onClick={() => {
                      setCategoryId(c.id);
                      setPopover(null);
                    }}
                  >
                    <span className={cn("size-2 shrink-0 rounded-full", CATEGORY_DOT[c.color])} />
                    <span className="truncate">{c.name}</span>
                  </OptionRow>
                ))}
                {categories.length === 0 && (
                  <p className="px-2.5 py-2 text-[13px] text-muted-foreground">
                    Belum ada kategori. Tambahkan di Pengaturan.
                  </p>
                )}
              </PopoverContent>
            </Popover>

            {/* Prioritas */}
            <Popover open={popover === "priority"} onOpenChange={(o) => setPopover(o ? "priority" : null)}>
              <PopoverTrigger asChild>
                <Chip
                  icon={Flag}
                  active={priority !== "medium"}
                  className={cn(priority === "high" && "text-prio-high")}
                >
                  {PRIORITY_LABEL[priority]}
                </Chip>
              </PopoverTrigger>
              <PopoverContent className="w-48 p-1.5">
                {PRIORITY_OPTIONS.map((p) => (
                  <OptionRow
                    key={p.value}
                    selected={priority === p.value}
                    onClick={() => {
                      setPriority(p.value);
                      setPopover(null);
                    }}
                  >
                    <Flag
                      className={cn(
                        "size-3.5",
                        p.value === "high" && "text-prio-high",
                        p.value === "medium" && "text-prio-medium",
                        p.value === "low" && "text-prio-low",
                      )}
                    />
                    Prioritas {p.label.toLowerCase()}
                  </OptionRow>
                ))}
              </PopoverContent>
            </Popover>

            {/* Pengingat */}
            <Popover open={popover === "reminder"} onOpenChange={(o) => setPopover(o ? "reminder" : null)}>
              <PopoverTrigger asChild>
                <Chip icon={Bell} active={effReminders.length > 0}>
                  {reminderLabel}
                </Chip>
              </PopoverTrigger>
              <PopoverContent className="w-64 p-1.5">
                {REMINDER_OPTIONS.map((r) => {
                  const selected = effReminders.includes(r.value);
                  return (
                    <OptionRow
                      key={r.value}
                      selected={selected}
                      onClick={() => {
                        freezeAuto();
                        touch("reminders");
                        setReminders(
                          selected
                            ? effReminders.filter((v) => v !== r.value)
                            : [...effReminders, r.value],
                        );
                      }}
                    >
                      {r.label}
                    </OptionRow>
                  );
                })}
                {effAllDay && (
                  <p className="px-2.5 pt-1 pb-1.5 text-[12px] text-subtle-foreground">
                    Untuk aktivitas tanpa jam, pengingat dihitung dari pukul 09:00.
                  </p>
                )}
              </PopoverContent>
            </Popover>

            {!showNotes && (
              <Chip icon={NotebookPen} onClick={() => setShowNotes(true)}>
                Catatan
              </Chip>
            )}
          </div>

          {showNotes && (
            <Textarea
              autoFocus={!task?.notes}
              value={notes}
              maxLength={5000}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan, tautan, atau detail lain…"
              className="mt-4 min-h-24 max-h-60"
            />
          )}

          {error && (
            <p className="mt-3 text-[13px] text-destructive" role="alert">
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
              aria-label="Hapus aktivitas"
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

      {!isNew && task && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogTitle>Hapus aktivitas?</AlertDialogTitle>
            <AlertDialogDescription>
              “{task.title}” akan dihapus permanen beserta pengingatnya.
            </AlertDialogDescription>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  deleteTask.mutate(task);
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
