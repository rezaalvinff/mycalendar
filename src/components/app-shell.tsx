"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CalendarDays,
  CalendarRange,
  History,
  LayoutGrid,
  Plus,
  Settings,
  Sun,
  Calendar,
  Search,
  Target,
} from "lucide-react";
import { Wordmark } from "@/components/logo";
import { TaskEditorProvider, useTaskEditor } from "@/components/task-editor";
import { useTask } from "@/lib/queries";
import { syncPushSubscription } from "@/lib/push";
import { isDayKey } from "@/lib/time";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Ringkasan", icon: LayoutGrid },
  { href: "/today", label: "Hari ini", icon: Sun },
  { href: "/week", label: "Minggu", icon: CalendarRange },
  { href: "/month", label: "Bulan", icon: Calendar },
  { href: "/year", label: "Tahun", icon: CalendarDays },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/history", label: "Riwayat", icon: History },
  { href: "/settings", label: "Pengaturan", icon: Settings },
] as const;

const MOBILE_NAV = [
  { href: "/", label: "Ringkasan", icon: LayoutGrid, match: ["/"] },
  { href: "/today", label: "Hari ini", icon: Sun, match: ["/today"] },
  { href: "/week", label: "Kalender", icon: CalendarRange, match: ["/week", "/month", "/year"] },
  { href: "/goals", label: "Goals", icon: Target, match: ["/goals"] },
  { href: "/history", label: "Riwayat", icon: History, match: ["/history"] },
  { href: "/settings", label: "Atur", icon: Settings, match: ["/settings"] },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function Sidebar() {
  const pathname = usePathname();
  const { openNew } = useTaskEditor();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border px-3 py-6 lg:flex">
      <Link href="/" className="mb-8 px-3">
        <Wordmark />
      </Link>
      <button
        type="button"
        onClick={() => openNew()}
        className="mx-1 mb-6 flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium whitespace-nowrap text-primary-foreground transition-colors hover:bg-primary/90"
      >
        <Plus className="size-4" />
        Tambah aktivitas
        <kbd className="ml-auto rounded border border-primary-foreground/30 px-1.5 text-[11px] font-normal opacity-80">
          N
        </kbd>
      </button>
      <nav className="flex flex-col gap-0.5">
        {NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex h-9 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                active
                  ? "bg-muted font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <item.icon className={cn("size-4", active && "text-primary")} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <Link
        href="/history?scope=all&focus=1"
        className="mt-auto flex h-9 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
      >
        <Search className="size-4" />
        Cari aktivitas
        <kbd className="ml-auto rounded border border-border px-1.5 text-[11px]">/</kbd>
      </Link>
    </aside>
  );
}

function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/90 pb-safe backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex max-w-md">
        {MOBILE_NAV.map((item) => {
          const active = item.match.some((m) => isActive(pathname, m));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] transition-colors",
                active ? "text-foreground" : "text-subtle-foreground",
              )}
            >
              <item.icon className={cn("size-[21px]", active && "text-primary")} strokeWidth={active ? 2.2 : 1.8} />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function QuickAddButton() {
  const { openNew } = useTaskEditor();
  return (
    <button
      type="button"
      onClick={() => openNew()}
      aria-label="Tambah aktivitas"
      className="fixed right-5 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-40 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_30px_-10px_rgb(60_80_60/0.6)] transition-transform active:scale-95 lg:hidden"
    >
      <Plus className="size-6" />
    </button>
  );
}

/** Membuka editor dari tautan (?new=1, ?task=<id>) dan pintasan keyboard. */
function DeepLinks() {
  const { openNew, openEdit } = useTaskEditor();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const taskId = params.get("task");
  const isNew = params.get("new") === "1";
  const { data: task } = useTask(taskId);

  useEffect(() => {
    if (!isNew && !(taskId && task)) return;
    const d = params.get("d");
    if (isNew) openNew(isDayKey(d) ? { date: d } : {});
    else if (task) openEdit(task);
    const next = new URLSearchParams(params.toString());
    next.delete("new");
    next.delete("task");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [isNew, taskId, task, params, pathname, router, openNew, openEdit]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement;
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        document.querySelector("[role=dialog]")
      ) {
        return;
      }
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        const d = params.get("d");
        openNew(isDayKey(d) && pathname === "/today" ? { date: d } : {});
      } else if (e.key === "/") {
        e.preventDefault();
        router.push("/history?scope=all&focus=1");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openNew, params, pathname, router]);

  return null;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    syncPushSubscription().catch(() => undefined);
  }, []);

  return (
    <TaskEditorProvider>
      <div className="flex min-h-dvh">
        <Sidebar />
        <main className="min-w-0 flex-1 pb-[calc(env(safe-area-inset-bottom)+96px)] lg:pb-12">{children}</main>
      </div>
      <MobileNav />
      <QuickAddButton />
      <Suspense>
        <DeepLinks />
      </Suspense>
    </TaskEditorProvider>
  );
}
