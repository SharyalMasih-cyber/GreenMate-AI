-- GREENMATE AI: user-owned plant life-cycle and visual growth journal.
create table if not exists public.plant_growth_logs (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.garden_plants(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  stage text not null check (stage in ('seed','germination','seedling','vegetative','budding','flowering','fruiting','mature')),
  recorded_on date not null default current_date,
  height_cm numeric(10,2) check (height_cm is null or height_cm >= 0),
  leaf_count integer check (leaf_count is null or leaf_count >= 0),
  notes text check (notes is null or char_length(notes) <= 1000),
  image_url text,
  created_at timestamptz not null default now()
);

create index if not exists plant_growth_logs_plant_date_idx
  on public.plant_growth_logs (plant_id, recorded_on desc, created_at desc);
create index if not exists plant_growth_logs_user_idx
  on public.plant_growth_logs (user_id);

alter table public.plant_growth_logs enable row level security;

drop policy if exists "Users manage own plant growth logs" on public.plant_growth_logs;
create policy "Users manage own plant growth logs"
on public.plant_growth_logs
for all to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.garden_plants gp
    where gp.id = plant_id and gp.user_id = (select auth.uid())
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.garden_plants gp
    where gp.id = plant_id and gp.user_id = (select auth.uid())
  )
);

grant select, insert, update, delete on public.plant_growth_logs to authenticated;
