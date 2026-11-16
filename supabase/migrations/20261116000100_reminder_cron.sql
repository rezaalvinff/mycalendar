-- =====================================================================
-- Dayline — penjadwalan pengingat dengan Supabase Cron (pg_cron + pg_net)
--
-- Cron berjalan setiap menit dan HANYA memanggil Edge Function
-- `send-reminders` bila memang ada pengingat yang jatuh tempo, sehingga
-- kuota Edge Function gratis tetap hemat.
--
-- URL project dan secret cron dibaca dari Supabase Vault saat runtime.
-- Buat kedua secret ini sekali di SQL Editor (lihat README):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'dayline_project_url');
--   select vault.create_secret('<CRON_SECRET>', 'dayline_cron_secret');
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function public.dispatch_due_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (
    select 1 from public.reminder_jobs
    where status = 'pending' and fire_at <= now()
  ) then
    return;
  end if;

  select decrypted_secret into v_url
  from vault.decrypted_secrets where name = 'dayline_project_url' limit 1;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets where name = 'dayline_cron_secret' limit 1;

  if v_url is null or v_secret is null then
    raise warning 'Dayline: secret dayline_project_url / dayline_cron_secret belum dibuat di Vault';
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', v_secret
    ),
    body := jsonb_build_object('source', 'pg_cron'),
    timeout_milliseconds := 20000
  );
end;
$$;

revoke all on function public.dispatch_due_reminders() from public, anon, authenticated;

-- cron.schedule dengan nama yang sama akan memperbarui job (idempoten).
select cron.schedule(
  'dayline-send-reminders',
  '* * * * *',
  $$ select public.dispatch_due_reminders(); $$
);

select cron.schedule(
  'dayline-cleanup-reminders',
  '17 3 * * *',
  $$ select public.cleanup_reminder_jobs(); $$
);
