-- GREENMATE AI profile, avatar storage, and Punjab-only signup gate.
alter table public.profiles
  add column if not exists garden_name text,
  add column if not exists province text not null default 'Punjab',
  add column if not exists district text,
  add column if not exists location_text text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists avatar_url text;

alter table public.profiles drop constraint if exists profiles_punjab_district_check;
alter table public.profiles add constraint profiles_punjab_district_check
check (
  district is null or district in (
    'Attock','Bahawalnagar','Bahawalpur','Bhakkar','Chakwal','Chiniot',
    'Dera Ghazi Khan','Faisalabad','Gujranwala','Gujrat','Hafizabad','Jhang',
    'Jhelum','Kasur','Khanewal','Khushab','Kot Addu','Lahore','Layyah',
    'Lodhran','Mandi Bahauddin','Mianwali','Multan','Murree','Muzaffargarh',
    'Nankana Sahib','Narowal','Okara','Pakpattan','Rahim Yar Khan','Rajanpur',
    'Rawalpindi','Sahiwal','Sargodha','Sheikhupura','Sialkot','Talagang',
    'Taunsa','Toba Tek Singh','Vehari','Wazirabad'
  )
);

create or replace function public.handle_new_greenmate_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_district text;
begin
  requested_district := coalesce(new.raw_user_meta_data ->> 'district', '');
  if not (requested_district = any (array[
    'Attock','Bahawalnagar','Bahawalpur','Bhakkar','Chakwal','Chiniot',
    'Dera Ghazi Khan','Faisalabad','Gujranwala','Gujrat','Hafizabad','Jhang',
    'Jhelum','Kasur','Khanewal','Khushab','Kot Addu','Lahore','Layyah',
    'Lodhran','Mandi Bahauddin','Mianwali','Multan','Murree','Muzaffargarh',
    'Nankana Sahib','Narowal','Okara','Pakpattan','Rahim Yar Khan','Rajanpur',
    'Rawalpindi','Sahiwal','Sargodha','Sheikhupura','Sialkot','Talagang',
    'Taunsa','Toba Tek Singh','Vehari','Wazirabad'
  ])) then
    raise exception 'GREENMATE AI registration is currently available only in Punjab, Pakistan. Select a valid Punjab district.';
  end if;

  insert into public.profiles (id, full_name, garden_name, province, district, city)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'garden_name', ''),
    'Punjab',
    requested_district,
    nullif(new.raw_user_meta_data ->> 'city', '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    garden_name = excluded.garden_name,
    province = 'Punjab',
    district = excluded.district,
    city = excluded.city;
  return new;
end;
$$;

-- Keep existing own-profile RLS and enforce the Punjab boundary on profile edits too.
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (
  id = (select auth.uid())
  and province = 'Punjab'
  and (
    district is null or district in (
      'Attock','Bahawalnagar','Bahawalpur','Bhakkar','Chakwal','Chiniot',
      'Dera Ghazi Khan','Faisalabad','Gujranwala','Gujrat','Hafizabad','Jhang',
      'Jhelum','Kasur','Khanewal','Khushab','Kot Addu','Lahore','Layyah',
      'Lodhran','Mandi Bahauddin','Mianwali','Multan','Murree','Muzaffargarh',
      'Nankana Sahib','Narowal','Okara','Pakpattan','Rahim Yar Khan','Rajanpur',
      'Rawalpindi','Sahiwal','Sargodha','Sheikhupura','Sialkot','Talagang',
      'Taunsa','Toba Tek Singh','Vehari','Wazirabad'
    )
  )
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('greenmate-avatars','greenmate-avatars',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "GreenMate avatar public read" on storage.objects;
create policy "GreenMate avatar public read" on storage.objects
for select using (bucket_id = 'greenmate-avatars');

drop policy if exists "GreenMate users upload own avatar" on storage.objects;
create policy "GreenMate users upload own avatar" on storage.objects
for insert to authenticated
with check (bucket_id = 'greenmate-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "GreenMate users update own avatar" on storage.objects;
create policy "GreenMate users update own avatar" on storage.objects
for update to authenticated
using (bucket_id = 'greenmate-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'greenmate-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "GreenMate users delete own avatar" on storage.objects;
create policy "GreenMate users delete own avatar" on storage.objects
for delete to authenticated
using (bucket_id = 'greenmate-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

grant select, update on public.profiles to authenticated;
