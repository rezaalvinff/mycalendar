/**
 * Utilitas tanggal & waktu Dayline.
 *
 * Seluruh aplikasi memakai zona waktu Asia/Jakarta (WIB, UTC+7, tanpa DST)
 * dan format 24 jam. Hari direpresentasikan sebagai "day key" berformat
 * YYYY-MM-DD agar perhitungan kalender tidak terpengaruh zona waktu perangkat.
 */

export const APP_TIME_ZONE = "Asia/Jakarta";
const OFFSET_MS = 7 * 60 * 60 * 1000; // WIB = UTC+7 (Indonesia tidak memakai DST)
const DAY_MS = 24 * 60 * 60 * 1000;

export type DayKey = string;

const pad = (n: number) => String(n).padStart(2, "0");

function parts(key: DayKey): [number, number, number] {
  const [y, m, d] = key.split("-").map(Number);
  return [y, m, d];
}

/** Membentuk key dari komponen kalender (bulan 1–12, boleh overflow). */
export function makeKey(year: number, month: number, day: number): DayKey {
  const date = new Date(Date.UTC(year, month - 1, day));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function isDayKey(value: string | null | undefined): value is DayKey {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = parts(value);
  return makeKey(y, m, d) === value;
}

/** Key hari (WIB) untuk sebuah instan waktu. */
export function keyOf(input: Date | string | number): DayKey {
  const t = new Date(input).getTime() + OFFSET_MS;
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function todayKey(): DayKey {
  return keyOf(Date.now());
}

/** Instan 00:00 WIB pada hari tersebut. */
export function startOfDay(key: DayKey): Date {
  const [y, m, d] = parts(key);
  return new Date(Date.UTC(y, m - 1, d) - OFFSET_MS);
}

/** Menggabungkan day key + "HH:MM" (WIB) menjadi ISO string UTC. */
export function combine(key: DayKey, time: string): string {
  const [y, m, d] = parts(key);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh, mm) - OFFSET_MS).toISOString();
}

/** "HH:MM" (WIB) dari sebuah instan. */
export function timeOf(input: Date | string): string {
  const d = new Date(new Date(input).getTime() + OFFSET_MS);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** Jam saat ini di WIB (0–23). */
export function currentHour(): number {
  return new Date(Date.now() + OFFSET_MS).getUTCHours();
}

export function addDays(key: DayKey, amount: number): DayKey {
  const [y, m, d] = parts(key);
  return makeKey(y, m, d + amount);
}

export function diffDays(a: DayKey, b: DayKey): number {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / DAY_MS);
}

/** 0 = Senin … 6 = Minggu */
export function weekdayIndex(key: DayKey): number {
  const [y, m, d] = parts(key);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function startOfWeek(key: DayKey): DayKey {
  return addDays(key, -weekdayIndex(key));
}

export function weekDays(key: DayKey): DayKey[] {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function startOfMonth(key: DayKey): DayKey {
  const [y, m] = parts(key);
  return makeKey(y, m, 1);
}

export function addMonths(key: DayKey, amount: number): DayKey {
  const [y, m, d] = parts(key);
  const target = makeKey(y, m + amount, 1);
  const [ty, tm] = parts(target);
  return makeKey(ty, tm, Math.min(d, daysInMonth(ty, tm)));
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function yearOf(key: DayKey): number {
  return parts(key)[0];
}

export function monthOf(key: DayKey): number {
  return parts(key)[1];
}

export function dayOf(key: DayKey): number {
  return parts(key)[2];
}

/** Grid bulan dimulai Senin; 5 atau 6 minggu. */
export function monthGrid(key: DayKey): DayKey[] {
  const first = startOfMonth(key);
  const [y, m] = parts(first);
  const start = startOfWeek(first);
  const total = weekdayIndex(first) + daysInMonth(y, m);
  const weeks = Math.ceil(total / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
}

export function isSameMonth(a: DayKey, b: DayKey): boolean {
  return a.slice(0, 7) === b.slice(0, 7);
}

// ------------------------------------------------------------------
// Format (bahasa Indonesia)
// ------------------------------------------------------------------

export const WEEKDAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
export const WEEKDAY_LONG = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const MONTH_LONG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
export const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

/** "Senin, 16 November 2026" */
export function formatDayLong(key: DayKey, withYear = true): string {
  const [y, m, d] = parts(key);
  const base = `${WEEKDAY_LONG[weekdayIndex(key)]}, ${d} ${MONTH_LONG[m - 1]}`;
  return withYear ? `${base} ${y}` : base;
}

/** "16 Nov 2026" */
export function formatDayShort(key: DayKey, withYear = true): string {
  const [y, m, d] = parts(key);
  return withYear ? `${d} ${MONTH_SHORT[m - 1]} ${y}` : `${d} ${MONTH_SHORT[m - 1]}`;
}

/** "November 2026" */
export function formatMonthYear(key: DayKey): string {
  const [y, m] = parts(key);
  return `${MONTH_LONG[m - 1]} ${y}`;
}

/** "16 – 22 November 2026" */
export function formatWeekRange(key: DayKey): string {
  const start = startOfWeek(key);
  const end = addDays(start, 6);
  const [sy, sm, sd] = parts(start);
  const [ey, em, ed] = parts(end);
  if (sy !== ey) return `${sd} ${MONTH_SHORT[sm - 1]} ${sy} – ${ed} ${MONTH_SHORT[em - 1]} ${ey}`;
  if (sm !== em) return `${sd} ${MONTH_SHORT[sm - 1]} – ${ed} ${MONTH_SHORT[em - 1]} ${ey}`;
  return `${sd} – ${ed} ${MONTH_LONG[em - 1]} ${ey}`;
}

/** Label relatif: "Hari ini", "Besok", "Kemarin", atau tanggal. */
export function relativeDayLabel(key: DayKey, today: DayKey = todayKey()): string {
  const diff = diffDays(key, today);
  if (diff === 0) return "Hari ini";
  if (diff === 1) return "Besok";
  if (diff === -1) return "Kemarin";
  if (diff === 2) return "Lusa";
  return formatDayLong(key, yearOf(key) !== yearOf(today));
}

/** Rentang ISO [from, to) untuk sekumpulan hari. */
export function rangeOf(fromKey: DayKey, toKeyExclusive: DayKey): { from: string; to: string } {
  return {
    from: startOfDay(fromKey).toISOString(),
    to: startOfDay(toKeyExclusive).toISOString(),
  };
}

/** Normalisasi input jam bebas ("9", "930", "9.30", "09:30") menjadi "HH:MM". */
export function normalizeTime(raw: string): string | null {
  const value = raw.trim().replace(/[.,h]/g, ":");
  let hh: number;
  let mm = 0;
  if (/^\d{1,2}$/.test(value)) {
    hh = Number(value);
  } else if (/^\d{3,4}$/.test(value)) {
    hh = Number(value.slice(0, value.length - 2));
    mm = Number(value.slice(-2));
  } else {
    const match = value.match(/^(\d{1,2}):(\d{1,2})$/);
    if (!match) return null;
    hh = Number(match[1]);
    mm = Number(match[2]);
  }
  if (hh > 23 || mm > 59) return null;
  return `${pad(hh)}:${pad(mm)}`;
}

export function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes);
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}
