begin;

alter table public.profiles
  add column if not exists position text;

alter table public.profiles
  add column if not exists prefix text,
  add column if not exists name_en text,
  add column if not exists last_name_en text,
  add column if not exists national_id text,
  add column if not exists birth_date date,
  add column if not exists house_no text,
  add column if not exists moo text,
  add column if not exists soi text,
  add column if not exists street text,
  add column if not exists postal_code text,
  add column if not exists card_id text,
  add column if not exists reference_id text,
  add column if not exists show_mobile_phone boolean not null default true,
  add column if not exists show_email boolean not null default true;

alter table public.school_settings
  add column if not exists admin_settings jsonb not null default '{}'::jsonb;

alter table public.master_data
  drop constraint if exists master_data_category_check;

alter table public.master_data
  add constraint master_data_category_check
  check (category in (
    'student_leave_type', 'staff_leave_type', 'student_status', 'staff_status',
    'education_level', 'period', 'student_type', 'staff_position'
  ));

drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles for insert to authenticated
  with check (public.is_admin());

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles for delete to authenticated
  using (public.is_admin());

commit;
