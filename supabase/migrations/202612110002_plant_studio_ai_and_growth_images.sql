-- GreenMate Plant Studio: user-owned AI reports and generated growth illustrations.
-- Safe to run after the existing garden_plants and auth schema migrations.

create table if not exists public.plant_ai_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plant_id uuid not null references public.garden_plants(id) on delete cascade,
  image_url text,
  question text,
  language text not null default 'roman' check (language in ('roman','urdu','english')),
  report text not null,
  provider text not null default 'unknown',
  created_at timestamptz not null default now()
);
create index if not exists plant_ai_analyses_plant_created_idx on public.plant_ai_analyses(plant_id, created_at desc);
alter table public.plant_ai_analyses enable row level security;
drop policy if exists "Users manage own plant AI analyses" on public.plant_ai_analyses;
create policy "Users manage own plant AI analyses" on public.plant_ai_analyses
for all to authenticated
using (user_id = (select auth.uid()) and exists (select 1 from public.garden_plants gp where gp.id = plant_id and gp.user_id = (select auth.uid())))
with check (user_id = (select auth.uid()) and exists (select 1 from public.garden_plants gp where gp.id = plant_id and gp.user_id = (select auth.uid())));
grant select, insert, update, delete on public.plant_ai_analyses to authenticated;

create table if not exists public.plant_growth_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plant_id uuid not null references public.garden_plants(id) on delete cascade,
  stage_day integer not null check (stage_day in (1,3,7,15,30,45,60,90)),
  stage_label text not null,
  image_url text not null,
  prompt text not null,
  created_at timestamptz not null default now()
);
create index if not exists plant_growth_images_plant_day_idx on public.plant_growth_images(plant_id, stage_day, created_at desc);
alter table public.plant_growth_images enable row level security;
drop policy if exists "Users manage own plant growth images" on public.plant_growth_images;
create policy "Users manage own plant growth images" on public.plant_growth_images
for all to authenticated
using (user_id = (select auth.uid()) and exists (select 1 from public.garden_plants gp where gp.id = plant_id and gp.user_id = (select auth.uid())))
with check (user_id = (select auth.uid()) and exists (select 1 from public.garden_plants gp where gp.id = plant_id and gp.user_id = (select auth.uid())));
grant select, insert, update, delete on public.plant_growth_images to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('greenmate-growth-images', 'greenmate-growth-images', true, 10485760, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 10485760, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "Users upload own generated growth images" on storage.objects;
create policy "Users upload own generated growth images" on storage.objects
for insert to authenticated with check (bucket_id = 'greenmate-growth-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users update own generated growth images" on storage.objects;
create policy "Users update own generated growth images" on storage.objects
for update to authenticated using (bucket_id = 'greenmate-growth-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'greenmate-growth-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Users delete own generated growth images" on storage.objects;
create policy "Users delete own generated growth images" on storage.objects
for delete to authenticated using (bucket_id = 'greenmate-growth-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Public read GreenMate growth images" on storage.objects;
create policy "Public read GreenMate growth images" on storage.objects
for select to public using (bucket_id = 'greenmate-growth-images');
