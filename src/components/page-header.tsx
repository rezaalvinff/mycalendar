"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  actions,
  className,
  children,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className={cn("pt-safe", className)}>
      <div className="flex items-end justify-between gap-4 pt-6 lg:pt-10">
        <div className="min-w-0">
          {eyebrow && <p className="mb-1 text-[13px] text-muted-foreground">{eyebrow}</p>}
          <h1 className="font-display font-semibold text-[26px] leading-tight tracking-tight text-balance sm:text-[28px] lg:text-[34px]">
            {title}
          </h1>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export function PeriodNav({
  onPrev,
  onNext,
  onToday,
  isCurrent,
  todayLabel = "Hari ini",
  prevLabel = "Sebelumnya",
  nextLabel = "Berikutnya",
}: {
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  isCurrent: boolean;
  todayLabel?: string;
  prevLabel?: string;
  nextLabel?: string;
}) {
  return (
    <>
      {!isCurrent && (
        <Button variant="outline" size="sm" onClick={onToday} className="mr-1">
          {todayLabel}
        </Button>
      )}
      <Button variant="ghost" size="icon-sm" onClick={onPrev} aria-label={prevLabel}>
        <ChevronLeft />
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={onNext} aria-label={nextLabel}>
        <ChevronRight />
      </Button>
    </>
  );
}

const CAL_TABS = [
  { href: "/week", label: "Minggu" },
  { href: "/month", label: "Bulan" },
  { href: "/year", label: "Tahun" },
];

/** Pengalih Minggu/Bulan/Tahun (khusus ponsel; desktop memakai sidebar). */
export function CalendarTabs() {
  const pathname = usePathname();
  return (
    <div className="mt-4 flex rounded-full bg-muted p-1 lg:hidden">
      {CAL_TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex-1 rounded-full py-1.5 text-center text-[13px] transition-colors",
              active ? "bg-surface font-medium text-foreground shadow-sm" : "text-muted-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}

export function SectionTitle({
  children,
  action,
  className,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 px-3", className)}>
      <h2 className="text-[13px] font-medium tracking-wide text-muted-foreground uppercase">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center animate-fade-up">
      <p className="font-display font-semibold tracking-tight text-lg">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-1 px-3 py-2" aria-busy="true" aria-label="Memuat">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 py-3">
          <div className="size-[22px] rounded-full bg-muted" />
          <div className="h-3.5 flex-1 animate-pulse rounded bg-muted" style={{ maxWidth: `${70 - i * 9}%` }} />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="px-3 py-10 text-center">
      <p className="text-sm text-muted-foreground">Gagal memuat data: {error.message}</p>
      <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  );
}
