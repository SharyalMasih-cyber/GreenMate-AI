-- GreenMate AI Autopilot: one editable care plan per user-owned plant.
create table if not exists public.plant_care_plans (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null unique references public.garden_plants(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  water_interval_days integer not null default 3 check (water_interval_days between 1 and 30),
  sunlight_hours numeric(3,1) not null default 5 check (sunlight_hours between 0 and 16),
  condition text not null default 'Good' check (condition in ('Good','Needs attention','Poor')),
  growth_status text not null default 'Normal' check (growth_status in ('Normal','Growing well','Slow growth','New growth')),
  notes text not null default '' check (char_length(notes) <= 600),
  last_watered_at timestamptz,
  next_water_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists plant_care_plans_user_idx on public.plant_care_plans(user_id, enabled);
alter table public.plant_care_plans enable row level security;
drop policy if exists "Users manage own plant care plans" on public.plant_care_plans;
create policy "Users manage own plant care plans" on public.plant_care_plans
  for all to authenticated
  using (user_id = (select auth.uid()) and exists (select 1 from public.garden_plants gp where gp.id = plant_id and gp.user_id = (select auth.uid())))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.garden_plants gp where gp.id = plant_id and gp.user_id = (select auth.uid())));
grant select, insert, update, delete on public.plant_care_plans to authenticated;
