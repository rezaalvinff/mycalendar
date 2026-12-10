export function SetupNotice() {
  return (
    <div className="space-y-3 text-sm">
      <h1 className="font-display font-semibold tracking-tight text-2xl">Hampir siap</h1>
      <p className="text-muted-foreground">
        Supabase belum dikonfigurasi. Isi <code className="rounded bg-muted px-1">NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
        <code className="rounded bg-muted px-1">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> pada file{" "}
        <code className="rounded bg-muted px-1">.env.local</code> (atau Environment Variables di Vercel), lalu jalankan
        ulang aplikasi. Lihat README untuk panduan lengkap.
      </p>
    </div>
  );
}
