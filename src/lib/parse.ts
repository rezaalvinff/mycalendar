/**
 * Parser ringan untuk Quick Add berbahasa Indonesia.
 * Contoh: "Rapat tim besok jam 14", "Olahraga sabtu 06.30-07.30", "Bayar listrik 25/11"
 */
import {
  addDays,
  makeKey,
  normalizeTime,
  todayKey,
  weekdayIndex,
  yearOf,
  monthOf,
  dayOf,
  diffDays,
  type DayKey,
} from "./time";

export interface ParsedQuickAdd {
  title: string;
  date: DayKey | null;
  start: string | null;
  end: string | null;
}

const WEEKDAYS: Record<string, number> = {
  senin: 0,
  selasa: 1,
  rabu: 2,
  kamis: 3,
  jumat: 4,
  "jum'at": 4,
  sabtu: 5,
  minggu: 6,
  ahad: 6,
};

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1,
  feb: 2, februari: 2,
  mar: 3, maret: 3,
  apr: 4, april: 4,
  mei: 5,
  jun: 6, juni: 6,
  jul: 7, juli: 7,
  agu: 8, agt: 8, agustus: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10,
  nov: 11, november: 11,
  des: 12, desember: 12,
};

const TIME = String.raw`(\d{1,2}(?:[:.]\d{2})?)`;

function cleanup(text: string): string {
  return text
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;])/g, "$1")
    .replace(/^[\s,.;-]+|[\s,.;-]+$/g, "")
    .trim();
}

export function parseQuickAdd(input: string, today: DayKey = todayKey()): ParsedQuickAdd {
  let text = ` ${input} `;
  let date: DayKey | null = null;
  let start: string | null = null;
  let end: string | null = null;

  const take = (regex: RegExp, handler: (m: RegExpMatchArray) => boolean) => {
    const match = text.match(regex);
    if (match && handler(match)) {
      text = text.replace(match[0], " ");
      return true;
    }
    return false;
  };

  // --- Tanggal relatif ---
  const relative: [RegExp, number][] = [
    [/\s(hari ini|nanti)\s/i, 0],
    [/\s(besok)\s/i, 1],
    [/\s(lusa)\s/i, 2],
    [/\s(minggu depan)\s/i, 7],
  ];
  for (const [regex, offset] of relative) {
    if (take(regex, () => ((date = addDays(today, offset)), true))) break;
  }

  // --- Nama hari ("senin", "hari senin", "senin depan") ---
  if (!date) {
    take(
      /\s(?:hari\s)?(senin|selasa|rabu|kamis|jum'?at|sabtu|minggu|ahad)(\sdepan)?\s/i,
      (m) => {
        const target = WEEKDAYS[m[1].toLowerCase()] ?? WEEKDAYS[m[1].toLowerCase().replace("'", "")];
        if (target === undefined) return false;
        const current = weekdayIndex(today);
        // "senin" = kemunculan berikutnya (termasuk hari ini);
        // "senin depan" = hari tersebut pada minggu berikutnya.
        const diff = m[2] ? 7 - current + target : (target - current + 7) % 7;
        date = addDays(today, diff);
        return true;
      },
    );
  }

  // --- Tanggal eksplisit: 25/11, 25-11-2026, 25 nov, 25 november 2026 ---
  if (!date) {
    take(/\s(?:tgl\.?\s|tanggal\s)?(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\s/i, (m) => {
      const d = Number(m[1]);
      const mo = Number(m[2]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
      let y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : yearOf(today);
      let key = makeKey(y, mo, d);
      if (dayOf(key) !== d) return false;
      if (!m[3] && diffDays(key, today) < 0) {
        y += 1;
        key = makeKey(y, mo, d);
      }
      date = key;
      return true;
    });
  }
  if (!date) {
    take(/\s(?:tgl\.?\s|tanggal\s)?(\d{1,2})\s([a-z]{3,9})\.?(?:\s(\d{4}))?\s/i, (m) => {
      const mo = MONTHS[m[2].toLowerCase()];
      const d = Number(m[1]);
      if (!mo || d < 1 || d > 31) return false;
      let y = m[3] ? Number(m[3]) : yearOf(today);
      let key = makeKey(y, mo, d);
      if (monthOf(key) !== mo) return false;
      if (!m[3] && diffDays(key, today) < 0) {
        y += 1;
        key = makeKey(y, mo, d);
      }
      date = key;
      return true;
    });
  }

  // --- Jam: "14:00-15:30", "jam 9", "pukul 07.30", "14.00" ---
  const rangeRegex = new RegExp(String.raw`\s(?:jam\s|pukul\s|pkl\.?\s)?${TIME}\s?(?:-|–|sampai|s\.?d\.?)\s?${TIME}\s`, "i");
  const taggedRegex = new RegExp(String.raw`\s(?:jam|pukul|pkl\.?)\s${TIME}(\s(?:pagi|siang|sore|malam))?\s`, "i");
  const plainRegex = /\s(\d{1,2}[:.]\d{2})(\s(?:pagi|siang|sore|malam))?\s/i;

  const applyPeriod = (time: string, period?: string): string => {
    if (!period) return time;
    const p = period.trim().toLowerCase();
    const [hour, mm] = time.split(":").map(Number);
    let h = hour;
    if ((p === "sore" || p === "malam") && h < 12) h += 12;
    if (p === "siang" && h < 11) h += 12;
    if (p === "malam" && h === 24) h = 0;
    return `${String(Math.min(h, 23)).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };

  const tookRange = take(rangeRegex, (m) => {
    const s = normalizeTime(m[1]);
    const e = normalizeTime(m[2]);
    if (!s || !e) return false;
    start = s;
    end = e > s ? e : null;
    return true;
  });
  const takeSingle = (m: RegExpMatchArray) => {
    const s = normalizeTime(m[1]);
    if (!s) return false;
    start = applyPeriod(s, m[2]);
    return true;
  };
  if (!tookRange && !take(taggedRegex, takeSingle)) take(plainRegex, takeSingle);

  const title = cleanup(text);
  return { title: title || input.trim(), date, start, end };
}
