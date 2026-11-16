import type { CategoryColor, Priority, ReminderOffset } from "./types";

export const REMINDER_OPTIONS: { value: ReminderOffset; label: string; short: string }[] = [
  { value: 0, label: "Saat dimulai", short: "Saat mulai" },
  { value: 5, label: "5 menit sebelumnya", short: "5 mnt" },
  { value: 15, label: "15 menit sebelumnya", short: "15 mnt" },
  { value: 30, label: "30 menit sebelumnya", short: "30 mnt" },
  { value: 60, label: "1 jam sebelumnya", short: "1 jam" },
  { value: 1440, label: "1 hari sebelumnya", short: "1 hari" },
];

export const PRIORITY_OPTIONS: { value: Priority; label: string }[] = [
  { value: "low", label: "Rendah" },
  { value: "medium", label: "Sedang" },
  { value: "high", label: "Tinggi" },
];

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
};

export const CATEGORY_COLORS: { value: CategoryColor; label: string }[] = [
  { value: "sage", label: "Sage" },
  { value: "sand", label: "Pasir" },
  { value: "clay", label: "Tanah liat" },
  { value: "sky", label: "Langit" },
  { value: "plum", label: "Plum" },
  { value: "slate", label: "Batu" },
];

/** Kelas Tailwind statis (agar terdeteksi saat build). */
export const CATEGORY_DOT: Record<CategoryColor, string> = {
  sage: "bg-cat-sage",
  sand: "bg-cat-sand",
  clay: "bg-cat-clay",
  sky: "bg-cat-sky",
  plum: "bg-cat-plum",
  slate: "bg-cat-slate",
};

export const CATEGORY_TEXT: Record<CategoryColor, string> = {
  sage: "text-cat-sage",
  sand: "text-cat-sand",
  clay: "text-cat-clay",
  sky: "text-cat-sky",
  plum: "text-cat-plum",
  slate: "text-cat-slate",
};

export const CATEGORY_BAR: Record<CategoryColor, string> = {
  sage: "border-l-cat-sage",
  sand: "border-l-cat-sand",
  clay: "border-l-cat-clay",
  sky: "border-l-cat-sky",
  plum: "border-l-cat-plum",
  slate: "border-l-cat-slate",
};
