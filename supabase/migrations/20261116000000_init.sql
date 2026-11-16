-- =====================================================================
-- Dayline — skema awal
-- Tabel: profiles, categories, tasks, push_subscriptions, reminder_jobs
-- Semua tabel memakai Row Level Security (RLS).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Helper: updated_at otomatis
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  timezone text not null default 'Asia/Jakarta',
  -- pengingat bawaan untuk aktivitas baru (menit sebelum mulai)
  default_reminders smallint[] not null default '{15}'
    check (default_reminders <@ array[0, 5, 15, 30, 60, 1440]::smallint[]),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create policy "profiles: baca milik sendiri" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: ubah milik sendiri" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles: buat milik sendiri" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  color text not null default 'sage'
    check (color in ('sage', 'sand', 'clay', 'sky', 'plum', 'slate')),
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index categories_user_name_key on public.categories (user_id, lower(name));
create index categories_user_idx on public.categories (user_id, position);

alter table public.categories enable row level security;

create policy "categories: baca milik sendiri" on public.categories
  for select to authenticated using (user_id = (select auth.uid()));
create policy "categories: buat milik sendiri" on public.categories
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "categories: ubah milik sendiri" on public.categories
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "categories: hapus milik sendiri" on public.categories
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- tasks (aktivitas)
-- ---------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  notes text check (char_length(notes) <= 5000),
  category_id uuid references public.categories (id) on delete set null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  -- untuk aktivitas tanpa jam (all_day) start_at = 00:00 waktu Asia/Jakarta
  start_at timestamptz not null,
  end_at timestamptz,
  all_day boolean not null default false,
  -- menit sebelum mulai: 0 = saat mulai, 5, 15, 30, 60, 1440 (1 hari)
  reminders smallint[] not null default '{}'
    check (reminders <@ array[0, 5, 15, 30, 60, 1440]::smallint[]),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_end_after_start check (end_at is null or end_at >= start_at)
);

create index tasks_user_start_idx on public.tasks (user_id, start_at);
create index tasks_category_idx on public.tasks (category_id);

create trigger tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;

create policy "tasks: baca milik sendiri" on public.tasks
  for select to authenticated using (user_id = (select auth.uid()));
create policy "tasks: buat milik sendiri" on public.tasks
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid())
      )
    )
  );
create policy "tasks: ubah milik sendiri" on public.tasks
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = (select auth.uid())
      )
    )
  );
create policy "tasks: hapus milik sendiri" on public.tasks
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- push_subscriptions (satu baris per perangkat/browser)
-- ---------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

create policy "push: baca milik sendiri" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "push: hapus milik sendiri" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));
-- insert/update hanya lewat fungsi save_push_subscription (endpoint bisa
-- berpindah pemilik bila satu perangkat dipakai akun lain).

create or replace function public.save_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 2048 then
    raise exception 'invalid endpoint' using errcode = '22023';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_uid, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent,
        updated_at = now();
end;
$$;

revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- reminder_jobs (antrean pengingat — dikelola otomatis oleh trigger)
-- ---------------------------------------------------------------------
create table public.reminder_jobs (
  id bigint generated always as identity primary key,
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  offset_minutes smallint not null,
  fire_at timestamptz not null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'skipped', 'failed')),
  attempts smallint not null default 0,
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  -- mencegah pengingat ganda untuk aktivitas, jenis pengingat, dan waktu yang sama
  constraint reminder_jobs_unique unique (task_id, offset_minutes, fire_at)
);

create index reminder_jobs_due_idx on public.reminder_jobs (fire_at) where status = 'pending';
create index reminder_jobs_user_idx on public.reminder_jobs (user_id);

alter table public.reminder_jobs enable row level security;

create policy "reminder_jobs: baca milik sendiri" on public.reminder_jobs
  for select to authenticated using (user_id = (select auth.uid()));
-- Tidak ada policy insert/update/delete: hanya trigger & Edge Function (service role).

-- Sinkronisasi pengingat setiap kali aktivitas dibuat/diubah.
-- * Pengingat yang belum terkirim dihapus lalu dibuat ulang sesuai jadwal baru.
-- * Aktivitas selesai => pengingat tertunda dibatalkan (dihapus).
-- * Aktivitas dihapus => pengingat ikut terhapus (on delete cascade).
-- * Pengingat yang sudah terkirim tidak dikirim ulang (unique constraint).
create or replace function public.sync_task_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anchor timestamptz;
begin
  if tg_op = 'UPDATE'
     and new.start_at is not distinct from old.start_at
     and new.all_day is not distinct from old.all_day
     and new.reminders is not distinct from old.reminders
     and new.completed_at is not distinct from old.completed_at then
    return null;
  end if;

  delete from public.reminder_jobs
  where task_id = new.id and status = 'pending';

  if new.completed_at is not null then
    return null;
  end if;

  -- Aktivitas tanpa jam: pengingat mengacu ke pukul 09:00 pada harinya.
  v_anchor := case when new.all_day then new.start_at + interval '9 hours' else new.start_at end;

  insert into public.reminder_jobs (task_id, user_id, offset_minutes, fire_at)
  select new.id, new.user_id, m, v_anchor - make_interval(mins => m)
  from (select distinct unnest(new.reminders) as m) r
  where v_anchor - make_interval(mins => m) > now() - interval '1 minute'
  on conflict (task_id, offset_minutes, fire_at) do nothing;

  return null;
end;
$$;

create trigger tasks_sync_reminders
  after insert or update on public.tasks
  for each row execute function public.sync_task_reminders();

-- Mengambil pengingat yang jatuh tempo secara atomik (FOR UPDATE SKIP LOCKED),
-- sehingga dua pemanggilan bersamaan tidak pernah mengirim pengingat yang sama.
create or replace function public.claim_due_reminders(p_limit integer default 200)
returns table (
  job_id bigint,
  task_id uuid,
  user_id uuid,
  offset_minutes smallint,
  fire_at timestamptz,
  attempts smallint,
  title text,
  start_at timestamptz,
  all_day boolean,
  completed_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Job yang macet di status processing (mis. fungsi timeout) ditandai gagal
  -- alih-alih diulang, supaya tidak ada notifikasi ganda.
  update public.reminder_jobs j
     set status = 'failed', last_error = coalesce(j.last_error, 'processing timeout')
   where j.status = 'processing' and j.locked_at < now() - interval '10 minutes';

  return query
  with due as (
    select j.id
    from public.reminder_jobs j
    where j.status = 'pending' and j.fire_at <= now()
    order by j.fire_at
    limit greatest(1, least(p_limit, 500))
    for update skip locked
  ),
  claimed as (
    update public.reminder_jobs j
       set status = 'processing', locked_at = now(), attempts = j.attempts + 1
      from due
     where j.id = due.id
    returning j.id, j.task_id, j.user_id, j.offset_minutes, j.fire_at, j.attempts
  )
  select c.id, c.task_id, c.user_id, c.offset_minutes, c.fire_at, c.attempts,
         t.title, t.start_at, t.all_day, t.completed_at
  from claimed c
  join public.tasks t on t.id = c.task_id;
end;
$$;

revoke all on function public.claim_due_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(integer) to service_role;

-- Membersihkan riwayat job lama (dipanggil cron harian).
create or replace function public.cleanup_reminder_jobs()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.reminder_jobs
  where status <> 'pending' and fire_at < now() - interval '30 days';
$$;

revoke all on function public.cleanup_reminder_jobs() from public, anon, authenticated;
grant execute on function public.cleanup_reminder_jobs() to service_role;

-- ---------------------------------------------------------------------
-- Statistik harian (dipakai tampilan Overview & Year).
-- security invoker => RLS tetap berlaku, user hanya melihat datanya sendiri.
-- ---------------------------------------------------------------------
create or replace function public.task_day_counts(p_from timestamptz, p_to timestamptz)
returns table (day date, total integer, done integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select (t.start_at at time zone 'Asia/Jakarta')::date as day,
         count(*)::integer as total,
         count(t.completed_at)::integer as done
  from public.tasks t
  where t.start_at >= p_from and t.start_at < p_to
  group by 1
  order by 1;
$$;

revoke all on function public.task_day_counts(timestamptz, timestamptz) from public, anon;
grant execute on function public.task_day_counts(timestamptz, timestamptz) to authenticated;

-- ---------------------------------------------------------------------
-- Profil + kategori awal untuk pengguna baru
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''))
  on conflict (id) do nothing;

  insert into public.categories (user_id, name, color, position)
  values (new.id, 'Kerja', 'sage', 0),
         (new.id, 'Pribadi', 'sand', 1),
         (new.id, 'Kesehatan', 'sky', 2)
  on conflict do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Grants standar Supabase untuk role API
grant select, insert, update, delete on public.profiles, public.categories, public.tasks to authenticated;
grant select, delete on public.push_subscriptions to authenticated;
grant select on public.reminder_jobs to authenticated;
revoke all on public.profiles, public.categories, public.tasks,
  public.push_subscriptions, public.reminder_jobs from anon;
