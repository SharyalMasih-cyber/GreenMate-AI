-- GREENMATE AI: Garden Designer, Soil Advisor, Smart Reminders and seasonal calendar support.
-- Run once in Supabase Dashboard -> SQL Editor on the SAME project used by .env.local.

-- Extend existing reminders table without dropping user data.
alter table public.care_reminders
  add column if not exists category text not null default 'Other',
  add column if not exists recurrence text not null default 'None',
  add column if not exists notes text,
  add column if not exists completed_at timestamptz;

-- Validate reminder categories/recurrence while keeping older rows valid.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'care_reminders_category_check') then
    alter table public.care_reminders add constraint care_reminders_category_check
      check (category in ('Watering','Fertilizer','Pruning','Repotting','Pest check','Planting','Other'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'care_reminders_recurrence_check') then
    alter table public.care_reminders add constraint care_reminders_recurrence_check
      check (recurrence in ('None','Daily','Weekly','Monthly'));
  end if;
end $$;

create index if not exists care_reminders_user_due_idx
  on public.care_reminders (user_id, completed, due_at);

create table if not exists public.garden_designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_type text not null check (char_length(space_type) between 1 and 80),
  length_ft numeric(8,2) not null check (length_ft > 0 and length_ft <= 500),
  width_ft numeric(8,2) not null check (width_ft > 0 and width_ft <= 500),
  sunlight text not null default 'Unknown',
  budget_level text not null default 'Low',
  design_style text not null default 'Low maintenance',
  notes text,
  design_report text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.soil_advisor_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plant_name text not null check (char_length(plant_name) between 1 and 100),
  soil_type text not null,
  ph_value numeric(3,1) check (ph_value is null or (ph_value >= 0 and ph_value <= 14)),
  growing_space text not null default 'Pot',
  symptoms text,
  report text not null,
  created_at timestamptz not null default now()
);

alter table public.garden_designs enable row level security;
alter table public.soil_advisor_reports enable row level security;

 drop policy if exists "Users manage own garden designs" on public.garden_designs;
create policy "Users manage own garden designs" on public.garden_designs
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

 drop policy if exists "Users manage own soil advisor reports" on public.soil_advisor_reports;
create policy "Users manage own soil advisor reports" on public.soil_advisor_reports
  for all to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.care_reminders to authenticated;
grant select, insert, update, delete on public.garden_designs to authenticated;
grant select, insert, update, delete on public.soil_advisor_reports to authenticated;
