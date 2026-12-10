-- =====================================================================
-- Dayline — goals tahunan
-- Goal bisa berupa "sekali capai" (target null, ditandai manual) atau
-- "terukur" (target angka + satuan, mis. 24 buku). Goal terukur otomatis
-- tercapai saat progress >= target.
-- =====================================================================

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year smallint not null check (year between 2000 and 2100),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  notes text check (char_length(notes) <= 2000),
  category_id uuid references public.categories (id) on delete set null,
  target numeric(12, 2) check (target is null or target > 0),
  progress numeric(12, 2) not null default 0 check (progress >= 0),
  unit text check (char_length(unit) <= 20),
  completed_at timestamptz,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index goals_user_year_idx on public.goals (user_id, year, position);
create index goals_category_idx on public.goals (category_id);

create trigger goals_updated_at
  before update on public.goals
  for each row execute function public.set_updated_at();

-- Goal terukur: status tercapai mengikuti progress.
create or replace function public.sync_goal_completion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.target is not null then
    if new.progress >= new.target then
      new.completed_at := coalesce(new.completed_at, now());
    else
      new.completed_at := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger goals_sync_completion
  before insert or update on public.goals
  for each row execute function public.sync_goal_completion();

alter table public.goals enable row level security;

create policy "goals: baca milik sendiri" on public.goals
  for select to authenticated using (user_id = (select auth.uid()));
create policy "goals: buat milik sendiri" on public.goals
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
create policy "goals: ubah milik sendiri" on public.goals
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
create policy "goals: hapus milik sendiri" on public.goals
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.goals to authenticated;
revoke all on public.goals from anon;
