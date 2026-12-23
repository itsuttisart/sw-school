begin;

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists nickname text,
  add column if not exists education_level text,
  add column if not exists class_full_name text,
  add column if not exists nationality text,
  add column if not exists ethnicity text,
  add column if not exists religion text,
  add column if not exists blood_type text,
  add column if not exists province_code text;

commit;
