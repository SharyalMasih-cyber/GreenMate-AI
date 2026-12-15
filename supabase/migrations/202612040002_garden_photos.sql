-- GREENMATE AI: plant photos in a private per-user upload path, served via a public read bucket.
-- Run this once in Supabase SQL Editor after the app update.
alter table public.garden_plants add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('greenmate-plant-images', 'greenmate-plant-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "GREENMATE users upload own plant photos" on storage.objects;
create policy "GREENMATE users upload own plant photos"
on storage.objects for insert to authenticated
with check (bucket_id = 'greenmate-plant-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "GREENMATE users update own plant photos" on storage.objects;
create policy "GREENMATE users update own plant photos"
on storage.objects for update to authenticated
using (bucket_id = 'greenmate-plant-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'greenmate-plant-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "GREENMATE users delete own plant photos" on storage.objects;
create policy "GREENMATE users delete own plant photos"
on storage.objects for delete to authenticated
using (bucket_id = 'greenmate-plant-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
