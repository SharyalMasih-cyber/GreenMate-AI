-- GREENMATE AI initial user-owned data schema.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  city text default 'Lahore',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.garden_plants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  species text check (species is null or char_length(species) <= 100),
  location text not null default 'Indoor' check (location in ('Indoor','Balcony','Terrace','Garden','Kitchen')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.care_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plant_id uuid references public.garden_plants(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  due_at timestamptz not null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_greenmate_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do update set full_name = excluded.full_name;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_greenmate on auth.users;
create trigger on_auth_user_created_greenmate
after insert on auth.users
for each row execute procedure public.handle_new_greenmate_user();

alter table public.profiles enable row level security;
alter table public.garden_plants enable row level security;
alter table public.care_reminders enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists "Users manage own plants" on public.garden_plants;
create policy "Users manage own plants" on public.garden_plants for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "Users manage own reminders" on public.care_reminders;
create policy "Users manage own reminders" on public.care_reminders for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.garden_plants to authenticated;
grant select, insert, update, delete on public.care_reminders to authenticated;
