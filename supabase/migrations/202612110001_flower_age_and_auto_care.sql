-- GreenMate AI: store flower age and extend per-flower autonomous care plans.
alter table public.garden_plants
  add column if not exists age_value numeric(7,2) not null default 0 check (age_value >= 0),
  add column if not exists age_unit text not null default 'months' check (age_unit in ('days','weeks','months','years')),
  add column if not exists planted_on date,
  add column if not exists sunlight_exposure text not null default '4-6 hours' check (sunlight_exposure in ('2-4 hours','4-6 hours','6+ hours'));

alter table public.plant_care_plans
  add column if not exists fertilizer_interval_days integer not null default 30 check (fertilizer_interval_days between 7 and 120),
  add column if not exists next_fertilizer_at timestamptz;

create index if not exists care_reminders_plant_due_idx
  on public.care_reminders(user_id, plant_id, completed, due_at);
