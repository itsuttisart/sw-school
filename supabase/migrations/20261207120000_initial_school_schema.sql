-- SW-SCHOOL initial Supabase schema
-- Run once in Supabase Dashboard > SQL Editor.
-- Auth users are created in Supabase Auth; passwords are never stored in public tables.
-- Before creating alias-based users, disable email confirmation in Supabase Auth:
-- alias emails end in .invalid and cannot receive email.

begin;

do $$ begin
  create type public.app_role as enum ('admin', 'teacher', 'student', 'parent');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.attendance_status as enum ('present', 'late', 'absent', 'leave', 'pending');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.leave_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.repair_status as enum ('pending', 'in_progress', 'completed');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'student',
  name text not null default '',
  username text unique,
  phone text,
  email text,
  student_id text unique,
  teacher_id text unique,
  student_number text,
  student_type text,
  class_name text,
  advisory_class text,
  department text,
  relationship text,
  status text,
  avatar_url text,
  address text,
  address_details text,
  province text,
  district text,
  subdistrict text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.school_classes (
  id uuid primary key default gen_random_uuid(),
  class_name text not null unique,
  education_level text,
  homeroom_teacher_id uuid references public.profiles(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.parent_student_links (
  parent_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  relationship text,
  created_at timestamptz not null default now(),
  primary key (parent_id, student_id),
  check (parent_id <> student_id)
);

create table if not exists public.master_data (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in (
    'student_leave_type', 'staff_leave_type', 'student_status', 'staff_status',
    'education_level', 'period', 'student_type'
  )),
  name text not null,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (category, name)
);

create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  starts_on date,
  ends_on date,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

create table if not exists public.school_periods (
  id uuid primary key default gen_random_uuid(),
  period_number integer not null unique check (period_number > 0),
  starts_at time not null,
  ends_at time not null,
  active boolean not null default true,
  check (ends_at > starts_at)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  subject_code text unique,
  name text not null,
  category text not null default 'general' check (category in ('general', 'religion', 'activity')),
  subject_type text,
  credits numeric(4,2) not null default 0 check (credits >= 0),
  education_level text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.taught_subjects (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  term_label text not null,
  created_at timestamptz not null default now(),
  unique (subject_id, teacher_id, term_label)
);

create table if not exists public.class_learning_plans (
  id uuid primary key default gen_random_uuid(),
  class_name text not null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  term_label text,
  registered boolean not null default false,
  created_at timestamptz not null default now(),
  unique (class_name, subject_id, term_label)
);

create table if not exists public.class_schedules (
  id uuid primary key default gen_random_uuid(),
  weekday text not null check (weekday in ('จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์')),
  period_number integer not null check (period_number > 0),
  class_name text not null,
  subject_id uuid references public.subjects(id) on delete set null,
  subject_name text not null,
  teacher_id uuid references public.profiles(id) on delete set null,
  teacher_name text not null,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  term_label text,
  created_at timestamptz not null default now(),
  unique (weekday, period_number, class_name),
  unique (weekday, period_number, teacher_id)
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  attendance_date date not null,
  status public.attendance_status not null,
  source text not null check (source in ('daily', 'subject', 'prayer')),
  subject_id uuid references public.subjects(id) on delete set null,
  subject_name text,
  arrival_time time,
  departure_time time,
  recorded_by uuid references public.profiles(id) on delete set null,
  note text,
  created_at timestamptz not null default now(),
  check ((source = 'subject' and subject_id is not null) or source <> 'subject')
);

create unique index if not exists attendance_daily_unique
  on public.attendance_records (student_id, attendance_date)
  where source = 'daily';
create unique index if not exists attendance_subject_unique
  on public.attendance_records (student_id, attendance_date, subject_id)
  where source = 'subject';
create unique index if not exists attendance_prayer_unique
  on public.attendance_records (student_id, attendance_date, subject_name)
  where source = 'prayer';

create table if not exists public.staff_attendance_records (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles(id) on delete cascade,
  attendance_date date not null,
  check_in timestamptz,
  check_out timestamptz,
  status text not null default 'present',
  latitude numeric(10,7),
  longitude numeric(10,7),
  note text,
  created_at timestamptz not null default now(),
  unique (staff_id, attendance_date)
);

create table if not exists public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete restrict,
  student_id uuid references public.profiles(id) on delete set null,
  leave_type text not null,
  start_date date not null,
  end_date date not null,
  reason text not null,
  status public.leave_status not null default 'pending',
  reviewer_note text not null default '',
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (teacher_id, parent_id),
  check (teacher_id <> parent_id)
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (length(trim(message)) > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.fee_groups (
  id uuid primary key default gen_random_uuid(),
  group_name text not null,
  term_label text not null,
  amount numeric(12,2) not null check (amount >= 0),
  due_date date,
  student_type text,
  class_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.student_payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  fee_group_id uuid references public.fee_groups(id) on delete set null,
  term_label text not null,
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'unpaid' check (status in ('paid', 'unpaid', 'partial', 'waived')),
  paid_at timestamptz,
  receipt_path text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  category text not null,
  quantity integer not null default 0 check (quantity >= 0),
  unit text not null,
  location text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.inventory_items(id) on delete set null,
  item_code text not null,
  item_name text not null,
  direction text not null check (direction in ('issue', 'return')),
  quantity integer not null check (quantity > 0),
  moved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  location text not null,
  reported_by uuid references public.profiles(id) on delete set null,
  reporter_name text not null,
  description text not null default '',
  status public.repair_status not null default 'pending',
  reported_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  document_number text not null unique,
  title text not null,
  direction text not null check (direction in ('หนังสือรับเข้า', 'หนังสือส่งออก')),
  document_date date not null default current_date,
  status text not null default 'รอดำเนินการ',
  attachment_name text,
  storage_path text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.archive_files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  mime_type text not null default 'application/octet-stream',
  storage_path text not null unique,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.student_behavior_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  points integer not null,
  reason text not null,
  recorded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.grade_components (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references public.subjects(id) on delete cascade,
  teacher_id uuid references public.profiles(id) on delete cascade,
  class_name text not null,
  term_label text not null,
  name text not null,
  max_score numeric(7,2) not null check (max_score >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.student_scores (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  component_id uuid not null references public.grade_components(id) on delete cascade,
  score numeric(7,2) check (score >= 0),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (student_id, component_id)
);

create table if not exists public.homework_assignments (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid references public.subjects(id) on delete set null,
  subject_name text not null,
  class_name text not null,
  title text not null,
  description text not null default '',
  due_at timestamptz,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  attachment_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.homework_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.homework_assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  message text not null default '',
  attachment_path text,
  submitted_at timestamptz not null default now(),
  score numeric(7,2),
  teacher_feedback text,
  unique (assignment_id, student_id)
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  audience_roles public.app_role[] not null default array['student','parent','teacher']::public.app_role[],
  published boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.popup_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null default '',
  image_path text,
  audience_roles public.app_role[] not null default array[]::public.app_role[],
  active boolean not null default true,
  starts_at timestamptz,
  expires_at timestamptz,
  duration_days integer check (duration_days is null or duration_days > 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  content text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.school_calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  audience_roles public.app_role[] not null default array['student','parent','teacher']::public.app_role[],
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create table if not exists public.student_activities (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  activity_date date,
  attachment_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.school_settings (
  id smallint primary key default 1 check (id = 1),
  school_code text not null default '',
  name text not null default '',
  short_name text not null default '',
  name_en text not null default '',
  short_name_en text not null default '',
  phone text not null default '',
  email text not null default '',
  address_no text not null default '',
  moo text not null default '',
  subdistrict text not null default '',
  district text not null default '',
  province text not null default '',
  postal_code text not null default '',
  map_location text not null default '',
  latitude numeric(10,7),
  longitude numeric(10,7),
  attendance_radius_m integer not null default 500 check (attendance_radius_m > 0),
  logo_path text,
  print_logo_path text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.school_settings (id) values (1) on conflict (id) do nothing;

insert into public.school_classes (class_name, education_level)
values ('ม.1/1', 'มัธยมศึกษาปีที่ 1'), ('ม.1/2', 'มัธยมศึกษาปีที่ 1'), ('ม.2/1', 'มัธยมศึกษาปีที่ 2')
on conflict (class_name) do nothing;

insert into public.school_periods (period_number, starts_at, ends_at)
values
  (1, '08:30', '09:20'),
  (2, '09:20', '10:10'),
  (3, '10:10', '11:00'),
  (4, '11:00', '11:50'),
  (5, '13:00', '13:50'),
  (6, '13:50', '14:40')
on conflict (period_number) do nothing;

insert into public.master_data (category, name, sort_order)
values
  ('student_leave_type', 'ลาป่วย', 1),
  ('student_leave_type', 'ลากิจส่วนตัว', 2),
  ('staff_leave_type', 'ลาป่วย', 1),
  ('staff_leave_type', 'ลากิจส่วนตัว', 2),
  ('staff_leave_type', 'ลาคลอดบุตร', 3),
  ('staff_leave_type', 'ลาพักผ่อน', 4),
  ('student_status', 'กำลังศึกษา', 1),
  ('student_status', 'จบการศึกษา', 2),
  ('student_status', 'ลาออก', 3),
  ('student_status', 'ย้ายสถานศึกษา', 4),
  ('student_status', 'พักการเรียน', 5),
  ('staff_status', 'ปฏิบัติงานปกติ', 1),
  ('staff_status', 'ลาศึกษาต่อ', 2),
  ('staff_status', 'ลาออก', 3),
  ('staff_status', 'เกษียณอายุ', 4),
  ('staff_status', 'ย้ายสถานศึกษา', 5)
on conflict (category, name) do nothing;

create or replace function public.internal_login_email(identifier text)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'alias-' || encode(convert_to(lower(trim(identifier)), 'UTF8'), 'hex') || '@login.sw-school.invalid';
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, email, phone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    new.email,
    new.phone
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_auth_user();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute procedure public.touch_updated_at();
drop trigger if exists inventory_items_touch_updated_at on public.inventory_items;
create trigger inventory_items_touch_updated_at before update on public.inventory_items
  for each row execute procedure public.touch_updated_at();
drop trigger if exists maintenance_requests_touch_updated_at on public.maintenance_requests;
create trigger maintenance_requests_touch_updated_at before update on public.maintenance_requests
  for each row execute procedure public.touch_updated_at();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create or replace function public.can_access_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or target_student_id = (select auth.uid())
    or exists (
      select 1 from public.parent_student_links
      where parent_id = (select auth.uid()) and student_id = target_student_id
    )
    or exists (
      select 1
      from public.profiles student
      join public.profiles teacher on teacher.id = (select auth.uid())
      where student.id = target_student_id
        and student.role = 'student'
        and teacher.role = 'teacher'
        and teacher.advisory_class is not null
        and teacher.advisory_class = student.class_name
    );
$$;

create or replace function public.can_access_profile(target_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_profile_id = (select auth.uid())
    or public.is_admin()
    or public.can_access_student(target_profile_id)
    or exists (
      select 1
      from public.parent_student_links link
      where link.parent_id = target_profile_id
        and public.can_access_student(link.student_id)
    );
$$;

create or replace function public.can_access_chat_thread(target_thread_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or exists (
    select 1 from public.chat_threads
    where id = target_thread_id
      and ((teacher_id = (select auth.uid()) and public.current_app_role() = 'teacher')
        or (parent_id = (select auth.uid()) and public.current_app_role() = 'parent'))
  );
$$;

create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
    and not public.is_admin()
    and coalesce(auth.role(), '') <> 'service_role'
    and current_user <> 'postgres' then
    raise exception 'Only an administrator can change profile roles';
  end if;
  if not public.is_admin()
    and coalesce(auth.role(), '') <> 'service_role'
    and current_user <> 'postgres'
    and (
      new.id is distinct from old.id
      or new.username is distinct from old.username
      or new.student_id is distinct from old.student_id
      or new.teacher_id is distinct from old.teacher_id
      or new.student_number is distinct from old.student_number
      or new.student_type is distinct from old.student_type
      or new.class_name is distinct from old.class_name
      or new.advisory_class is distinct from old.advisory_class
      or new.department is distinct from old.department
      or new.relationship is distinct from old.relationship
      or new.status is distinct from old.status
    ) then
    raise exception 'Only an administrator can change managed profile fields';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_role_escalation on public.profiles;
create trigger profiles_prevent_role_escalation before update on public.profiles
  for each row execute procedure public.prevent_profile_role_escalation();

alter table public.profiles enable row level security;
alter table public.school_classes enable row level security;
alter table public.parent_student_links enable row level security;
alter table public.master_data enable row level security;
alter table public.academic_years enable row level security;
alter table public.school_periods enable row level security;
alter table public.subjects enable row level security;
alter table public.taught_subjects enable row level security;
alter table public.class_learning_plans enable row level security;
alter table public.class_schedules enable row level security;
alter table public.attendance_records enable row level security;
alter table public.staff_attendance_records enable row level security;
alter table public.leave_requests enable row level security;
alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;
alter table public.fee_groups enable row level security;
alter table public.student_payments enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.maintenance_requests enable row level security;
alter table public.documents enable row level security;
alter table public.archive_files enable row level security;
alter table public.student_behavior_records enable row level security;
alter table public.grade_components enable row level security;
alter table public.student_scores enable row level security;
alter table public.homework_assignments enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.announcements enable row level security;
alter table public.popup_announcements enable row level security;
alter table public.user_notifications enable row level security;
alter table public.school_calendar_events enable row level security;
alter table public.student_activities enable row level security;
alter table public.school_settings enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.internal_login_email(text) to anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.can_access_student(uuid) to authenticated;
grant execute on function public.can_access_profile(uuid) to authenticated;
grant execute on function public.can_access_chat_thread(uuid) to authenticated;

drop policy if exists "profiles_select_visible" on public.profiles;
create policy "profiles_select_visible" on public.profiles for select to authenticated
  using (public.can_access_profile(id));
drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

drop policy if exists "classes_read_authenticated" on public.school_classes;
create policy "classes_read_authenticated" on public.school_classes for select to authenticated using (true);
drop policy if exists "classes_admin_manage" on public.school_classes;
create policy "classes_admin_manage" on public.school_classes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "parent_links_read_related" on public.parent_student_links;
create policy "parent_links_read_related" on public.parent_student_links for select to authenticated
  using (parent_id = (select auth.uid()) or public.is_admin() or public.can_access_student(student_id));
drop policy if exists "parent_links_admin_manage" on public.parent_student_links;
create policy "parent_links_admin_manage" on public.parent_student_links for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "master_data_read_authenticated" on public.master_data;
create policy "master_data_read_authenticated" on public.master_data for select to authenticated using (true);
drop policy if exists "master_data_admin_manage" on public.master_data;
create policy "master_data_admin_manage" on public.master_data for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "academic_years_read_authenticated" on public.academic_years;
create policy "academic_years_read_authenticated" on public.academic_years for select to authenticated using (true);
drop policy if exists "academic_years_admin_manage" on public.academic_years;
create policy "academic_years_admin_manage" on public.academic_years for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "periods_read_authenticated" on public.school_periods;
create policy "periods_read_authenticated" on public.school_periods for select to authenticated using (true);
drop policy if exists "periods_admin_manage" on public.school_periods;
create policy "periods_admin_manage" on public.school_periods for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "subjects_read_authenticated" on public.subjects;
create policy "subjects_read_authenticated" on public.subjects for select to authenticated using (true);
drop policy if exists "subjects_admin_manage" on public.subjects;
create policy "subjects_admin_manage" on public.subjects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "taught_subjects_read_authenticated" on public.taught_subjects;
create policy "taught_subjects_read_authenticated" on public.taught_subjects for select to authenticated using (true);
drop policy if exists "taught_subjects_admin_manage" on public.taught_subjects;
create policy "taught_subjects_admin_manage" on public.taught_subjects for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "learning_plans_read_authenticated" on public.class_learning_plans;
create policy "learning_plans_read_authenticated" on public.class_learning_plans for select to authenticated using (true);
drop policy if exists "learning_plans_admin_manage" on public.class_learning_plans;
create policy "learning_plans_admin_manage" on public.class_learning_plans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "schedules_read_authenticated" on public.class_schedules;
create policy "schedules_read_authenticated" on public.class_schedules for select to authenticated using (true);
drop policy if exists "schedules_admin_manage" on public.class_schedules;
create policy "schedules_admin_manage" on public.class_schedules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "attendance_read_related" on public.attendance_records;
create policy "attendance_read_related" on public.attendance_records for select to authenticated
  using (public.can_access_student(student_id));
drop policy if exists "attendance_insert_teacher_admin" on public.attendance_records;
create policy "attendance_insert_teacher_admin" on public.attendance_records for insert to authenticated
  with check (public.is_admin() or (recorded_by = (select auth.uid()) and public.current_app_role() = 'teacher' and public.can_access_student(student_id)));
drop policy if exists "attendance_update_teacher_admin" on public.attendance_records;
create policy "attendance_update_teacher_admin" on public.attendance_records for update to authenticated
  using (public.is_admin() or (recorded_by = (select auth.uid()) and public.current_app_role() = 'teacher' and public.can_access_student(student_id)))
  with check (public.is_admin() or (recorded_by = (select auth.uid()) and public.current_app_role() = 'teacher' and public.can_access_student(student_id)));
drop policy if exists "attendance_delete_admin" on public.attendance_records;
create policy "attendance_delete_admin" on public.attendance_records for delete to authenticated using (public.is_admin());

drop policy if exists "staff_attendance_read_self_admin" on public.staff_attendance_records;
create policy "staff_attendance_read_self_admin" on public.staff_attendance_records for select to authenticated
  using (staff_id = (select auth.uid()) or public.is_admin());
drop policy if exists "staff_attendance_write_self_admin" on public.staff_attendance_records;
create policy "staff_attendance_write_self_admin" on public.staff_attendance_records for all to authenticated
  using (staff_id = (select auth.uid()) or public.is_admin())
  with check (staff_id = (select auth.uid()) or public.is_admin());

drop policy if exists "leave_requests_read_related" on public.leave_requests;
create policy "leave_requests_read_related" on public.leave_requests for select to authenticated
  using (requester_id = (select auth.uid()) or public.is_admin() or (student_id is not null and public.can_access_student(student_id)));
drop policy if exists "leave_requests_create_self" on public.leave_requests;
create policy "leave_requests_create_self" on public.leave_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and (student_id is null or public.can_access_student(student_id))
  );
drop policy if exists "leave_requests_admin_review" on public.leave_requests;
create policy "leave_requests_admin_review" on public.leave_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "leave_requests_admin_delete" on public.leave_requests;
create policy "leave_requests_admin_delete" on public.leave_requests for delete to authenticated using (public.is_admin());

drop policy if exists "chat_threads_read_participants" on public.chat_threads;
create policy "chat_threads_read_participants" on public.chat_threads for select to authenticated
  using (public.can_access_chat_thread(id));
drop policy if exists "chat_threads_create_participants" on public.chat_threads;
create policy "chat_threads_create_participants" on public.chat_threads for insert to authenticated
  with check (
    (
      teacher_id = (select auth.uid())
      and public.current_app_role() = 'teacher'
      and exists (
        select 1
        from public.parent_student_links link
        join public.profiles student on student.id = link.student_id
        join public.profiles parent on parent.id = link.parent_id
        where link.parent_id = public.chat_threads.parent_id
          and student.class_name = (select advisory_class from public.profiles where id = (select auth.uid()))
          and parent.role = 'parent'
      )
    )
    or (
      parent_id = (select auth.uid())
      and public.current_app_role() = 'parent'
      and exists (
        select 1
        from public.parent_student_links link
        join public.profiles student on student.id = link.student_id
        join public.profiles teacher on teacher.id = public.chat_threads.teacher_id
        where link.parent_id = (select auth.uid())
          and teacher.role = 'teacher'
          and student.class_name = teacher.advisory_class
      )
    )
  );
drop policy if exists "chat_threads_admin_manage" on public.chat_threads;
create policy "chat_threads_admin_manage" on public.chat_threads for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "chat_messages_read_participants" on public.chat_messages;
create policy "chat_messages_read_participants" on public.chat_messages for select to authenticated
  using (public.can_access_chat_thread(thread_id));
drop policy if exists "chat_messages_insert_sender" on public.chat_messages;
create policy "chat_messages_insert_sender" on public.chat_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and public.can_access_chat_thread(thread_id));
drop policy if exists "chat_messages_admin_manage" on public.chat_messages;
create policy "chat_messages_admin_manage" on public.chat_messages for delete to authenticated using (public.is_admin());

drop policy if exists "fee_groups_read_authenticated" on public.fee_groups;
create policy "fee_groups_read_authenticated" on public.fee_groups for select to authenticated using (true);
drop policy if exists "fee_groups_admin_manage" on public.fee_groups;
create policy "fee_groups_admin_manage" on public.fee_groups for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "payments_read_related" on public.student_payments;
create policy "payments_read_related" on public.student_payments for select to authenticated
  using (public.can_access_student(student_id));
drop policy if exists "payments_admin_manage" on public.student_payments;
create policy "payments_admin_manage" on public.student_payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "inventory_read_authenticated" on public.inventory_items;
create policy "inventory_read_authenticated" on public.inventory_items for select to authenticated using (true);
drop policy if exists "inventory_admin_manage" on public.inventory_items;
create policy "inventory_admin_manage" on public.inventory_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "inventory_movements_read_authenticated" on public.inventory_movements;
create policy "inventory_movements_read_authenticated" on public.inventory_movements for select to authenticated using (true);
drop policy if exists "inventory_movements_admin_manage" on public.inventory_movements;
create policy "inventory_movements_admin_manage" on public.inventory_movements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "maintenance_read_reporter_admin" on public.maintenance_requests;
create policy "maintenance_read_reporter_admin" on public.maintenance_requests for select to authenticated
  using (reported_by = (select auth.uid()) or public.is_admin());
drop policy if exists "maintenance_create_self" on public.maintenance_requests;
create policy "maintenance_create_self" on public.maintenance_requests for insert to authenticated
  with check (reported_by = (select auth.uid()));
drop policy if exists "maintenance_admin_manage" on public.maintenance_requests;
create policy "maintenance_admin_manage" on public.maintenance_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "maintenance_admin_delete" on public.maintenance_requests;
create policy "maintenance_admin_delete" on public.maintenance_requests for delete to authenticated using (public.is_admin());

drop policy if exists "documents_admin_only" on public.documents;
create policy "documents_admin_only" on public.documents for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "archive_admin_only" on public.archive_files;
create policy "archive_admin_only" on public.archive_files for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "behavior_read_related" on public.student_behavior_records;
create policy "behavior_read_related" on public.student_behavior_records for select to authenticated
  using (public.can_access_student(student_id));
drop policy if exists "behavior_write_teacher_admin" on public.student_behavior_records;
create policy "behavior_write_teacher_admin" on public.student_behavior_records for insert to authenticated
  with check (public.is_admin() or (recorded_by = (select auth.uid()) and public.current_app_role() = 'teacher' and public.can_access_student(student_id)));
drop policy if exists "behavior_admin_manage" on public.student_behavior_records;
create policy "behavior_admin_manage" on public.student_behavior_records for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "grade_components_read_authenticated" on public.grade_components;
create policy "grade_components_read_authenticated" on public.grade_components for select to authenticated using (true);
drop policy if exists "grade_components_teacher_admin_manage" on public.grade_components;
create policy "grade_components_teacher_admin_manage" on public.grade_components for all to authenticated
  using (public.is_admin() or teacher_id = (select auth.uid()))
  with check (public.is_admin() or teacher_id = (select auth.uid()));

drop policy if exists "student_scores_read_related" on public.student_scores;
create policy "student_scores_read_related" on public.student_scores for select to authenticated
  using (public.can_access_student(student_id));
drop policy if exists "student_scores_teacher_admin_manage" on public.student_scores;
create policy "student_scores_teacher_admin_manage" on public.student_scores for all to authenticated
  using (public.is_admin() or exists (
    select 1 from public.grade_components component
    where component.id = component_id and component.teacher_id = (select auth.uid())
  ))
  with check (public.is_admin() or exists (
    select 1 from public.grade_components component
    where component.id = component_id and component.teacher_id = (select auth.uid())
  ));

drop policy if exists "homework_read_class" on public.homework_assignments;
create policy "homework_read_class" on public.homework_assignments for select to authenticated
  using (
    public.is_admin()
    or teacher_id = (select auth.uid())
    or exists (select 1 from public.profiles student where student.id = (select auth.uid()) and student.class_name = public.homework_assignments.class_name)
    or exists (
      select 1 from public.parent_student_links link
      join public.profiles student on student.id = link.student_id
      where link.parent_id = (select auth.uid()) and student.class_name = public.homework_assignments.class_name
    )
  );
drop policy if exists "homework_teacher_admin_manage" on public.homework_assignments;
create policy "homework_teacher_admin_manage" on public.homework_assignments for all to authenticated
  using (public.is_admin() or teacher_id = (select auth.uid()))
  with check (public.is_admin() or teacher_id = (select auth.uid()));

drop policy if exists "homework_submissions_read_related" on public.homework_submissions;
create policy "homework_submissions_read_related" on public.homework_submissions for select to authenticated
  using (
    student_id = (select auth.uid())
    or public.is_admin()
    or exists (select 1 from public.homework_assignments assignment where assignment.id = assignment_id and assignment.teacher_id = (select auth.uid()))
    or exists (select 1 from public.parent_student_links link where link.parent_id = (select auth.uid()) and link.student_id = student_id)
  );
drop policy if exists "homework_submissions_student_create" on public.homework_submissions;
create policy "homework_submissions_student_create" on public.homework_submissions for insert to authenticated
  with check (student_id = (select auth.uid()));
drop policy if exists "homework_submissions_teacher_admin_review" on public.homework_submissions;
create policy "homework_submissions_teacher_admin_review" on public.homework_submissions for update to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.homework_assignments assignment where assignment.id = assignment_id and assignment.teacher_id = (select auth.uid()))
  )
  with check (
    public.is_admin()
    or exists (select 1 from public.homework_assignments assignment where assignment.id = assignment_id and assignment.teacher_id = (select auth.uid()))
  );

drop policy if exists "announcements_read_audience" on public.announcements;
create policy "announcements_read_audience" on public.announcements for select to authenticated
  using (public.is_admin() or (published and public.current_app_role() = any(audience_roles)));
drop policy if exists "announcements_admin_manage" on public.announcements;
create policy "announcements_admin_manage" on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "popups_read_audience" on public.popup_announcements;
create policy "popups_read_audience" on public.popup_announcements for select to authenticated
  using (public.is_admin() or (active and public.current_app_role() = any(audience_roles)
    and (starts_at is null or starts_at <= now()) and (expires_at is null or expires_at > now())));
drop policy if exists "popups_admin_manage" on public.popup_announcements;
create policy "popups_admin_manage" on public.popup_announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "notifications_read_self" on public.user_notifications;
create policy "notifications_read_self" on public.user_notifications for select to authenticated
  using (recipient_id = (select auth.uid()) or public.is_admin());
drop policy if exists "notifications_update_self" on public.user_notifications;
create policy "notifications_update_self" on public.user_notifications for update to authenticated
  using (recipient_id = (select auth.uid()) or public.is_admin())
  with check (recipient_id = (select auth.uid()) or public.is_admin());
drop policy if exists "notifications_admin_manage" on public.user_notifications;
create policy "notifications_admin_manage" on public.user_notifications for insert to authenticated
  with check (public.is_admin());

drop policy if exists "calendar_read_audience" on public.school_calendar_events;
create policy "calendar_read_audience" on public.school_calendar_events for select to authenticated
  using (public.current_app_role() = any(audience_roles) or public.is_admin());
drop policy if exists "calendar_admin_manage" on public.school_calendar_events;
create policy "calendar_admin_manage" on public.school_calendar_events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "student_activities_read_related" on public.student_activities;
create policy "student_activities_read_related" on public.student_activities for select to authenticated
  using (public.can_access_student(student_id));
drop policy if exists "student_activities_owner_admin_manage" on public.student_activities;
create policy "student_activities_owner_admin_manage" on public.student_activities for all to authenticated
  using (student_id = (select auth.uid()) or public.is_admin())
  with check (student_id = (select auth.uid()) or public.is_admin());

drop policy if exists "school_settings_read_authenticated" on public.school_settings;
create policy "school_settings_read_authenticated" on public.school_settings for select to authenticated using (true);
drop policy if exists "school_settings_admin_manage" on public.school_settings;
create policy "school_settings_admin_manage" on public.school_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('school-documents', 'school-documents', false, 10485760),
  ('school-archive', 'school-archive', false, 52428800),
  ('student-submissions', 'student-submissions', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "school_files_admin_manage" on storage.objects;
create policy "school_files_admin_manage" on storage.objects for all to authenticated
  using (
    bucket_id in ('school-documents', 'school-archive')
    and public.is_admin()
  )
  with check (
    bucket_id in ('school-documents', 'school-archive')
    and public.is_admin()
  );

drop policy if exists "submission_files_owner_or_teacher" on storage.objects;
create policy "submission_files_owner_or_teacher" on storage.objects for select to authenticated
  using (
    bucket_id = 'student-submissions'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
      or public.can_access_student(((storage.foldername(name))[1])::uuid)
    )
  );
drop policy if exists "submission_files_student_upload" on storage.objects;
create policy "submission_files_student_upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'student-submissions'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.current_app_role() = 'student'
  );

commit;

-- First administrator setup:
-- 1) Create an Auth user with the email returned by:
--      select public.internal_login_email('admin');
-- 2) In SQL Editor, promote that Auth user:
--      update public.profiles
--      set role = 'admin', name = 'ผู้ดูแลระบบ'
--      where id = (select id from auth.users where email = public.internal_login_email('admin'));
-- 3) Repeat the Auth user creation for each login identifier (username, phone, or student ID),
--    then update that profile's role and school-specific fields in SQL Editor.
-- 4) Do not put a service_role key in the browser app or commit it to Git.
