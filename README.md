# Dayline

Personal productivity planner untuk desktop dan smartphone — satu source code, bisa di-install sebagai PWA di Android dan iPhone, dengan pengingat Web Push yang tetap terkirim saat aplikasi ditutup.

**Stack:** Next.js 16 + TypeScript · Tailwind CSS 4 + shadcn/ui · Supabase (Auth, PostgreSQL, Edge Functions, Cron) · Vercel · PWA + Web Push (VAPID).
Seluruh layanan memakai paket gratis — biaya operasional Rp0.

Fitur: Ringkasan, Hari ini, Minggu (Senin–Minggu), Bulan, Tahun, Goals tahunan (sekali capai atau terukur dengan angka, mis. 24 buku), Riwayat (pencarian + filter), Pengaturan. Quick Add memahami bahasa sehari-hari, mis. `Rapat tim besok jam 14`, `Olahraga sabtu 06.30-07.30`, `Bayar listrik 25/11`. Zona waktu Asia/Jakarta (WIB), format 24 jam.

---

## 1. Setup Supabase

1. Buat project gratis di [supabase.com](https://supabase.com).
2. Pasang Supabase CLI (sudah termasuk di `devDependencies`), lalu login & hubungkan project:
   ```bash
   npm install
   npx supabase login
   npx supabase link --project-ref <PROJECT_REF>
   ```
3. Terapkan skema database (tabel, RLS, trigger pengingat, cron):
   ```bash
   npx supabase db push
   ```
   Alternatif tanpa CLI: jalankan isi `supabase/migrations/*.sql` secara berurutan di **SQL Editor**.

   Setiap kali ada file migrasi baru (mis. setelah update), jalankan lagi `npx supabase db push --linked`. Hanya migrasi yang belum diterapkan yang akan dijalankan.
4. **Authentication → URL Configuration**
   - *Site URL*: `https://<domain-vercel-kamu>`
   - *Redirect URLs*: tambahkan `https://<domain-vercel-kamu>/auth/callback` dan `http://localhost:3000/auth/callback`

Tabel yang dibuat: `profiles`, `categories`, `tasks`, `goals`, `push_subscriptions`, `reminder_jobs` — semuanya dengan Row Level Security sehingga setiap pengguna hanya bisa mengakses datanya sendiri. Pengguna baru otomatis mendapat profil dan tiga kategori awal (bisa diubah/dihapus).

## 2. Environment variables

Salin `.env.example` menjadi `.env.local`:

| Variabel | Isi | Lokasi |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL (Settings → API) | Vercel + `.env.local` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | *Publishable key* (atau `anon` key lama) | Vercel + `.env.local` |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID public key | Vercel + `.env.local` |

Hanya kunci **publik** yang ada di frontend. `service_role`/secret key dan VAPID private key **hanya** disimpan sebagai secret Edge Function (langkah 3) dan tidak pernah di-commit — file `.env*` sudah di-ignore.

## 3. Notifikasi (Web Push + Edge Functions + Cron)

1. Buat pasangan kunci VAPID (sekali saja):
   ```bash
   npx web-push generate-vapid-keys
   ```
2. Buat secret acak untuk cron:
   ```bash
   openssl rand -hex 32
   ```
3. Simpan secret Edge Function (tidak pernah masuk ke frontend/GitHub):
   ```bash
   npx supabase secrets set VAPID_PUBLIC_KEY=<public> VAPID_PRIVATE_KEY=<private> VAPID_SUBJECT=mailto:email@kamu.com CRON_SECRET=<secret-cron>
   ```
4. Deploy Edge Functions:
   ```bash
   npx supabase functions deploy send-reminders --no-verify-jwt
   ```
   ```bash
   npx supabase functions deploy push-test --no-verify-jwt
   ```
5. Simpan URL project dan secret cron di **Vault** (SQL Editor):
   ```sql
   select vault.create_secret('https://<PROJECT_REF>.supabase.co', 'dayline_project_url');
   select vault.create_secret('<secret-cron yang sama>', 'dayline_cron_secret');
   ```

Cara kerjanya:
- Setiap aktivitas disimpan, trigger database membuat baris `reminder_jobs` untuk tiap pengingat (saat mulai, 5/15/30 menit, 1 jam, 1 hari sebelumnya). Untuk aktivitas tanpa jam, pengingat dihitung dari pukul 09:00 WIB.
- Supabase Cron (`pg_cron`) berjalan tiap menit dan **hanya** memanggil Edge Function `send-reminders` bila ada pengingat jatuh tempo — hemat kuota gratis.
- Edge Function mengklaim job secara atomik (`FOR UPDATE SKIP LOCKED`) lalu mengirim Web Push terenkripsi (RFC 8291/8292) ke semua perangkat pengguna. Constraint unik `(task_id, offset, fire_at)` mencegah notifikasi ganda.
- Aktivitas diselesaikan → pengingat yang belum terkirim dibatalkan. Aktivitas dihapus → pengingat ikut terhapus. Jadwal diubah → pengingat dijadwalkan ulang.
- Subscription yang sudah tidak berlaku (HTTP 404/410) otomatis dihapus.

Cek status cron di SQL Editor: `select * from cron.job_run_details order by start_time desc limit 10;`

## 4. Deploy ke Vercel

1. Push repository ke GitHub, lalu **Import Project** di [vercel.com](https://vercel.com) (paket Hobby gratis).
2. Isi tiga environment variable dari langkah 2 untuk Production (dan Preview bila perlu).
3. Deploy. Jika environment variable diubah kemudian, lakukan **Redeploy** (nilai `NEXT_PUBLIC_*` dibaca saat build).
4. Perbarui *Site URL* dan *Redirect URLs* Supabase dengan domain Vercel kamu.

## 5. Menjalankan secara lokal

```bash
npm install
```
```bash
npm run dev
```
Buka http://localhost:3000. Service worker hanya aktif di build produksi (`npm run build && npm start`) — gunakan itu untuk menguji PWA & notifikasi di localhost.

Opsional — Supabase lokal (butuh Docker): `npx supabase start`, lalu pakai URL & publishable key yang ditampilkan.

## 6. Instal sebagai aplikasi (PWA)

- **Android (Chrome):** buka situs → menu ⋮ → *Instal aplikasi* (atau tombol *Instal Dayline* di Pengaturan).
- **iPhone/iPad (Safari, iOS 16.4+):** tombol Bagikan → *Tambahkan ke Layar Utama* → buka Dayline dari ikon di Layar Utama.
- **Desktop (Chrome/Edge):** ikon instal di address bar.

## 7. Mengaktifkan notifikasi

1. Buka **Pengaturan → Notifikasi → Aktifkan notifikasi**, lalu izinkan.
   Di iPhone, langkah ini **harus** dilakukan dari aplikasi yang sudah dipasang di Layar Utama.
2. Tekan **Kirim notifikasi uji** untuk memastikan jalur push berfungsi.
3. Atur *Pengingat bawaan* — otomatis dipasang pada aktivitas baru yang memiliki jam. Setiap aktivitas bisa diatur pengingatnya sendiri lewat tombol 🔔 di editor.

Notifikasi dikirim walau aplikasi ditutup selama perangkat mendukung Web Push dan terhubung ke internet. Aktifkan di setiap perangkat yang ingin menerima pengingat.

## Catatan paket gratis

- Supabase Free: project dijeda setelah ±7 hari tanpa aktivitas; buka aplikasi secara rutin atau aktifkan kembali dari dashboard. Kuota Edge Function (500 ribu/bulan) jauh di atas kebutuhan karena fungsi hanya dipanggil saat ada pengingat.
- Vercel Hobby: cukup untuk penggunaan pribadi.

## Struktur

```
src/app            Rute Next.js (App Router) + manifest PWA
src/views          Tampilan: Ringkasan, Hari ini, Minggu, Bulan, Tahun, Goals, Riwayat, Pengaturan
src/components     Shell aplikasi, editor aktivitas (Quick Add), komponen shadcn/ui
src/lib            Supabase client, query, utilitas waktu WIB, parser Quick Add, Web Push client
public/sw.js       Service worker (cache offline + push + klik notifikasi)
supabase/          Migrasi SQL, Edge Functions (send-reminders, push-test), config
```
