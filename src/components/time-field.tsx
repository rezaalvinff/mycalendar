"use client";

import { useState } from "react";
import { normalizeTime } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Input jam 24 jam ("HH:MM") yang konsisten di semua perangkat. */
export function TimeField({
  value,
  onChange,
  placeholder = "--:--",
  className,
  id,
  allowEmpty = false,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  allowEmpty?: boolean;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [invalid, setInvalid] = useState(false);

  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    // sinkronkan ulang saat nilai dari luar berubah
    setPrevValue(value);
    setDraft(value);
    setInvalid(false);
  }

  function commit() {
    if (!draft.trim()) {
      if (allowEmpty) {
        onChange("");
        setInvalid(false);
      } else {
        setDraft(value);
      }
      return;
    }
    const normalized = normalizeTime(draft);
    if (normalized) {
      setDraft(normalized);
      setInvalid(false);
      onChange(normalized);
    } else {
      setInvalid(true);
    }
  }

  return (
    <input
      id={id}
      aria-label={ariaLabel}
      inputMode="numeric"
      autoComplete="off"
      maxLength={5}
      placeholder={placeholder}
      value={draft}
      aria-invalid={invalid || undefined}
      onChange={(e) => {
        let next = e.target.value.replace(/[^\d:.]/g, "").replace(".", ":");
        // sisipkan ":" otomatis setelah 2 digit jam
        if (/^\d{3}$/.test(next) && !next.includes(":") && Number(next.slice(0, 2)) <= 23) {
          next = `${next.slice(0, 2)}:${next.slice(2)}`;
        }
        setDraft(next);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        }
      }}
      className={cn(
        "tabular h-10 w-[4.75rem] rounded-lg border border-input bg-surface px-2 text-center text-base outline-none transition-[border-color,box-shadow] placeholder:text-subtle-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/25 aria-invalid:border-destructive md:text-sm",
        className,
      )}
    />
  );
}
