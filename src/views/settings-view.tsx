"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { Check, Download, Loader2, LogOut, Monitor, Moon, Plus, Share, Sun, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/page-header";
import { CATEGORY_COLORS, CATEGORY_DOT, REMINDER_OPTIONS } from "@/lib/constants";
import {
  useCategories,
  useDeleteCategory,
  useProfile,
  useSaveCategory,
  useUpdateProfile,
} from "@/lib/queries";
import {
  detachPushSubscription,
  disablePush,
  enablePush,
  getPushState,
  isIOS,
  isStandalone,
  sendTestPush,
  type PushState,
} from "@/lib/push";
import { getSupabase } from "@/lib/supabase/client";
import type { Category, CategoryColor, ReminderOffset } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useClientValue, useMounted } from "@/hooks/use-client";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-4 border-t border-border py-8 first:border-t-0 lg:grid-cols-[14rem_1fr] lg:gap-10">
      <div>
        <h2 className="text-[15px] font-medium">{title}</h2>
        {description && <p className="mt-1 text-[13px] text-muted-foreground">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

// ------------------------------------------------------------------
// Profil
// ------------------------------------------------------------------

function ProfileSection() {
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const [name, setName] = useState<string | null>(null);
  const [email, setEmail] = useState<string>("");

  useEffect(() => {
    getSupabase()
      .auth.getUser()
      .then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  const value = name ?? profile?.display_name ?? "";
  const dirty = name !== null && name.trim() !== (profile?.display_name ?? "");

  return (
    <Section title="Profil" description="Nama dipakai untuk sapaan di Ringkasan.">
      <form
        className="flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          update.mutate(
            { display_name: value.trim() || null },
            {
              onSuccess: () => {
                setName(null);
                toast.success("Profil disimpan");
              },
            },
          );
        }}
      >
        <Input
          aria-label="Nama panggilan"
          placeholder="Nama panggilan"
          value={value}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" variant="outline" disabled={!dirty || update.isPending}>
          Simpan
        </Button>
      </form>
      {email && <p className="mt-3 text-[13px] text-muted-foreground">Masuk sebagai {email}</p>}
    </Section>
  );
}

// ------------------------------------------------------------------
// Tampilan
// ------------------------------------------------------------------

function ThemeSection() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();

  const options = [
    { value: "light", label: "Terang", icon: Sun },
    { value: "dark", label: "Gelap", icon: Moon },
    { value: "system", label: "Ikuti sistem", icon: Monitor },
  ];

  return (
    <Section title="Tampilan" description="Pilih mode terang, gelap, atau ikuti perangkat.">
      <div className="inline-flex flex-wrap gap-2" role="radiogroup" aria-label="Tema">
        {options.map((o) => {
          const active = mounted && theme === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(o.value)}
              className={cn(
                "flex h-10 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
                active
                  ? "border-primary/50 bg-accent text-accent-foreground"
                  : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <o.icon className="size-4" />
              {o.label}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] text-muted-foreground">Zona waktu: Asia/Jakarta (WIB) · format 24 jam</p>
    </Section>
  );
}

// ------------------------------------------------------------------
// Notifikasi
// ------------------------------------------------------------------

const PUSH_COPY: Record<PushState, string> = {
  on: "Aktif di perangkat ini. Pengingat tetap dikirim walau aplikasi ditutup.",
  off: "Belum aktif di perangkat ini.",
  denied: "Izin notifikasi diblokir. Buka pengaturan browser/perangkat untuk mengizinkan notifikasi dari Dayline.",
  unsupported: "Browser ini tidak mendukung Web Push. Coba Chrome, Edge, Firefox, atau Safari terbaru.",
  "needs-install":
    "Di iPhone/iPad, notifikasi hanya tersedia setelah Dayline dipasang ke Layar Utama (iOS 16.4+). Lihat bagian Instal aplikasi.",
  unconfigured: "VAPID public key belum dikonfigurasi pada server. Lihat README.",
};

function NotificationSection() {
  const { data: profile } = useProfile();
  const update = useUpdateProfile();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState<null | "toggle" | "test">(null);

  useEffect(() => {
    getPushState()
      .then(setState)
      .catch(() => setState("unsupported"));
  }, []);

  async function toggle() {
    setBusy("toggle");
    try {
      const next = state === "on" ? await disablePush() : await enablePush();
      setState(next);
      if (next === "on") toast.success("Notifikasi diaktifkan");
      if (next === "denied") toast.error("Izin notifikasi ditolak");
    } catch (error) {
      toast.error("Gagal mengubah notifikasi", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(null);
    }
  }

  async function test() {
    setBusy("test");
    try {
      await sendTestPush();
      toast.success("Notifikasi uji dikirim", { description: "Seharusnya muncul dalam beberapa detik." });
    } catch (error) {
      toast.error("Notifikasi uji gagal", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setBusy(null);
    }
  }

  const defaults = profile?.default_reminders ?? [];

  return (
    <Section
      title="Notifikasi"
      description="Pengingat dikirim lewat Web Push, seperti aplikasi kalender."
    >
      <div className="max-w-xl space-y-6">
        <div>
          <p className="text-sm text-muted-foreground">{state ? PUSH_COPY[state] : "Memeriksa…"}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(state === "on" || state === "off") && (
              <Button onClick={toggle} disabled={busy !== null} variant={state === "on" ? "outline" : "default"}>
                {busy === "toggle" && <Loader2 className="animate-spin" />}
                {state === "on" ? "Matikan di perangkat ini" : "Aktifkan notifikasi"}
              </Button>
            )}
            {state === "on" && (
              <Button variant="ghost" onClick={test} disabled={busy !== null}>
                {busy === "test" && <Loader2 className="animate-spin" />}
                Kirim notifikasi uji
              </Button>
            )}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium">Pengingat bawaan</p>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Otomatis dipasang saat kamu menambahkan aktivitas yang memiliki jam.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {REMINDER_OPTIONS.map((r) => {
              const active = defaults.includes(r.value);
              return (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={active}
                  disabled={!profile}
                  onClick={() => {
                    const next = (
                      active ? defaults.filter((v) => v !== r.value) : [...defaults, r.value]
                    ).sort((a, b) => a - b) as ReminderOffset[];
                    update.mutate({ default_reminders: next });
                  }}
                  className={cn(
                    "flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors",
                    active
                      ? "border-transparent bg-accent text-accent-foreground"
                      : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {active && <Check className="size-3.5" />}
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------
// Kategori
// ------------------------------------------------------------------

function ColorPicker({ value, onChange }: { value: CategoryColor; onChange: (c: CategoryColor) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-muted"
          aria-label="Pilih warna"
        >
          <span className={cn("size-3.5 rounded-full", CATEGORY_DOT[value])} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2">
        <div className="flex gap-1">
          {CATEGORY_COLORS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              aria-label={c.label}
              onClick={() => {
                onChange(c.value);
                setOpen(false);
              }}
              className={cn(
                "flex size-9 items-center justify-center rounded-full hover:bg-muted",
                value === c.value && "bg-muted",
              )}
            >
              <span className={cn("size-4 rounded-full", CATEGORY_DOT[c.value])} />
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const save = useSaveCategory();
  const remove = useDeleteCategory();
  const [name, setName] = useState(category.name);
  const [confirm, setConfirm] = useState(false);

  function commit(color = category.color) {
    const trimmed = name.trim();
    if (!trimmed) {
      setName(category.name);
      return;
    }
    if (trimmed === category.name && color === category.color) return;
    save.mutate({ id: category.id, name: trimmed, color });
  }

  return (
    <li className="flex items-center gap-1">
      <ColorPicker value={category.color} onChange={(c) => commit(c)} />
      <input
        value={name}
        maxLength={40}
        aria-label="Nama kategori"
        onChange={(e) => setName(e.target.value)}
        onBlur={() => commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="h-10 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-sm outline-none hover:bg-muted/60 focus-visible:bg-muted/60"
      />
      <Button
        variant="subtle"
        size="icon"
        aria-label={`Hapus kategori ${category.name}`}
        onClick={() => setConfirm(true)}
      >
        <Trash2 />
      </Button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogTitle>Hapus kategori “{category.name}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Aktivitas dalam kategori ini tidak dihapus, hanya menjadi tanpa kategori.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => remove.mutate(category.id)}>Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function CategorySection() {
  const { data: categories = [], isPending } = useCategories();
  const save = useSaveCategory();
  const [name, setName] = useState("");
  const [color, setColor] = useState<CategoryColor>("sage");

  return (
    <Section title="Kategori" description="Kelompokkan aktivitas. Ketuk nama untuk mengubah.">
      <div className="max-w-md">
        {isPending ? (
          <p className="text-sm text-subtle-foreground">Memuat…</p>
        ) : (
          <ul className="-ml-2 space-y-0.5">
            {categories.map((c) => (
              <CategoryRow key={`${c.id}-${c.name}-${c.color}`} category={c} />
            ))}
          </ul>
        )}
        <form
          className="-ml-2 mt-2 flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            save.mutate({ name, color }, { onSuccess: () => setName("") });
          }}
        >
          <ColorPicker value={color} onChange={setColor} />
          <Input
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="Kategori baru"
            aria-label="Nama kategori baru"
          />
          <Button type="submit" variant="outline" size="icon" aria-label="Tambah kategori" disabled={!name.trim() || save.isPending}>
            <Plus />
          </Button>
        </form>
      </div>
    </Section>
  );
}

// ------------------------------------------------------------------
// Instal aplikasi
// ------------------------------------------------------------------

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function InstallSection() {
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const mounted = useMounted();
  const ios = useClientValue(isIOS, false);
  const standalone = useClientValue(isStandalone, false);
  const [justInstalled, setJustInstalled] = useState(false);
  const installedNow = standalone || justInstalled;

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
    };
    const installed = () => setJustInstalled(true);
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  if (!mounted) return null;

  return (
    <Section title="Instal aplikasi" description="Buka Dayline seperti aplikasi native dari layar utama.">
      {installedNow ? (
        <p className="text-sm text-muted-foreground">Dayline sudah terpasang di perangkat ini.</p>
      ) : ios ? (
        <ol className="max-w-md list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground marker:text-subtle-foreground">
          <li>Buka Dayline di Safari.</li>
          <li>
            Ketuk tombol Bagikan <Share className="inline size-4 align-text-bottom" />.
          </li>
          <li>Pilih “Tambahkan ke Layar Utama”, lalu ketuk Tambah.</li>
          <li>Buka Dayline dari Layar Utama, lalu aktifkan notifikasi di halaman ini.</li>
        </ol>
      ) : prompt ? (
        <Button
          onClick={async () => {
            await prompt.prompt();
            await prompt.userChoice;
            setPrompt(null);
          }}
        >
          <Download /> Instal Dayline
        </Button>
      ) : (
        <p className="max-w-md text-sm text-muted-foreground">
          Gunakan menu browser lalu pilih “Instal aplikasi” atau “Tambahkan ke layar utama”. Di Android (Chrome),
          tombol instal juga muncul di sini setelah halaman dimuat beberapa saat.
        </p>
      )}
    </Section>
  );
}

// ------------------------------------------------------------------
// Akun
// ------------------------------------------------------------------

function AccountSection() {
  const router = useRouter();
  const qc = useQueryClient();
  const [loading, setLoading] = useState(false);

  return (
    <Section title="Akun" description="Seluruh data tersimpan permanen di akun Supabase kamu.">
      <Button
        variant="outline"
        disabled={loading}
        onClick={async () => {
          setLoading(true);
          try {
            await detachPushSubscription().catch(() => undefined);
            await getSupabase().auth.signOut();
            qc.clear();
            router.replace("/login");
            router.refresh();
          } finally {
            setLoading(false);
          }
        }}
      >
        {loading ? <Loader2 className="animate-spin" /> : <LogOut />}
        Keluar
      </Button>
    </Section>
  );
}

export function SettingsView() {
  return (
    <div className="mx-auto max-w-4xl px-4 lg:px-8">
      <PageHeader title="Pengaturan" />
      <div className="mt-4">
        <ProfileSection />
        <ThemeSection />
        <NotificationSection />
        <CategorySection />
        <InstallSection />
        <AccountSection />
      </div>
    </div>
  );
}
