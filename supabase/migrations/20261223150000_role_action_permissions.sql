begin;

create table if not exists public.custom_roles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category public.app_role not null check (category in ('teacher', 'student', 'parent')),
  description text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (category, name)
);

alter table public.profiles
  add column if not exists custom_role_id uuid references public.custom_roles(id) on delete set null;

alter table public.role_menu_permissions
  add column if not exists can_view boolean not null default false,
  add column if not exists can_create boolean not null default false,
  add column if not exists can_update boolean not null default false,
  add column if not exists can_delete boolean not null default false;

update public.role_menu_permissions
set can_view = allowed,
    can_create = allowed,
    can_update = allowed and role in ('admin', 'teacher'),
    can_delete = allowed and role = 'admin';

create table if not exists public.custom_role_menu_permissions (
  role_id uuid not null references public.custom_roles(id) on delete cascade,
  menu_key text not null references public.menu_items(key) on delete cascade,
  can_view boolean not null default false,
  can_create boolean not null default false,
  can_update boolean not null default false,
  can_delete boolean not null default false,
  primary key (role_id, menu_key),
  check (not (can_create or can_update or can_delete) or can_view)
);

alter table public.custom_roles enable row level security;
alter table public.custom_role_menu_permissions enable row level security;

grant select, insert, update, delete on public.custom_roles to authenticated;
grant select, insert, update, delete on public.custom_role_menu_permissions to authenticated;

drop policy if exists "custom_roles_read_authenticated" on public.custom_roles;
create policy "custom_roles_read_authenticated" on public.custom_roles
  for select to authenticated using (active or public.is_admin());

drop policy if exists "custom_roles_admin_manage" on public.custom_roles;
create policy "custom_roles_admin_manage" on public.custom_roles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "custom_role_menu_permissions_read_authenticated" on public.custom_role_menu_permissions;
create policy "custom_role_menu_permissions_read_authenticated" on public.custom_role_menu_permissions
  for select to authenticated using (true);

drop policy if exists "custom_role_menu_permissions_admin_manage" on public.custom_role_menu_permissions;
create policy "custom_role_menu_permissions_admin_manage" on public.custom_role_menu_permissions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.validate_profile_custom_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.custom_role_id is not null and not exists (
    select 1
    from public.custom_roles role
    where role.id = new.custom_role_id
      and role.category = new.role
      and role.active
  ) then
    raise exception 'Custom role must be active and match the profile category';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_validate_custom_role on public.profiles;
create trigger profiles_validate_custom_role
  before insert or update of role, custom_role_id on public.profiles
  for each row execute function public.validate_profile_custom_role();

create or replace function public.prevent_profile_custom_role_escalation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.custom_role_id is distinct from old.custom_role_id
    and not public.is_admin()
    and coalesce(auth.role(), '') <> 'service_role'
    and current_user <> 'postgres' then
    raise exception 'Only an administrator can change a profile custom role';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_prevent_custom_role_escalation on public.profiles;
create trigger profiles_prevent_custom_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_profile_custom_role_escalation();

create table if not exists public.student_course_registrations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  class_name text not null,
  enrollment_type text not null check (enrollment_type in ('general', 'religion')),
  term_label text not null,
  registered_at timestamptz not null default now(),
  unique (student_id, subject_id, term_label)
);

drop policy if exists "course_registrations_admin_create" on public.student_course_registrations;
drop policy if exists "course_registrations_admin_update" on public.student_course_registrations;
drop policy if exists "course_registrations_admin_delete" on public.student_course_registrations;
drop policy if exists "subjects_create" on public.subjects;
drop policy if exists "subjects_update" on public.subjects;
drop policy if exists "subjects_delete" on public.subjects;
drop policy if exists "taught_subjects_create" on public.taught_subjects;
drop policy if exists "taught_subjects_update" on public.taught_subjects;
drop policy if exists "taught_subjects_delete" on public.taught_subjects;
drop policy if exists "learning_plans_create" on public.class_learning_plans;
drop policy if exists "learning_plans_update" on public.class_learning_plans;
drop policy if exists "learning_plans_delete" on public.class_learning_plans;
drop policy if exists "schedules_create" on public.class_schedules;
drop policy if exists "schedules_update" on public.class_schedules;
drop policy if exists "schedules_delete" on public.class_schedules;
drop policy if exists "announcements_create" on public.announcements;
drop policy if exists "announcements_update" on public.announcements;
drop policy if exists "announcements_delete" on public.announcements;
drop policy if exists "leave_requests_read_related" on public.leave_requests;
drop policy if exists "leave_requests_create_self" on public.leave_requests;
drop policy if exists "leave_requests_admin_review" on public.leave_requests;

drop function if exists public.has_menu_action(text, text);
drop function if exists public.allowed_menu_items();

create or replace function public.allowed_menu_items()
returns table (
  key text,
  label text,
  route text,
  section text,
  sort_order integer,
  can_view boolean,
  can_create boolean,
  can_update boolean,
  can_delete boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    mi.key,
    mi.label,
    mi.route,
    mi.section,
    mi.sort_order,
    case when public.is_admin() then true else coalesce(custom_permission.can_view, base_permission.can_view, base_permission.allowed, false) end,
    case when public.is_admin() then true else coalesce(custom_permission.can_create, base_permission.can_create, false) end,
    case when public.is_admin() then true else coalesce(custom_permission.can_update, base_permission.can_update, false) end,
    case when public.is_admin() then true else coalesce(custom_permission.can_delete, base_permission.can_delete, false) end
  from public.menu_items mi
  left join public.profiles profile on profile.id = (select auth.uid())
  left join public.role_menu_permissions base_permission
    on base_permission.menu_key = mi.key
   and base_permission.role = profile.role
   and profile.custom_role_id is null
  left join public.custom_role_menu_permissions custom_permission
    on custom_permission.menu_key = mi.key
   and custom_permission.role_id = profile.custom_role_id
   and exists (
     select 1 from public.custom_roles active_role
     where active_role.id = profile.custom_role_id and active_role.active
   )
  where mi.active
    and (
      public.is_admin()
      or coalesce(custom_permission.can_view, base_permission.can_view, base_permission.allowed, false)
    )
  order by mi.sort_order;
$$;

create or replace function public.has_menu_action(target_menu_key text, target_action text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((
    select case target_action
      when 'view' then permission.can_view
      when 'create' then permission.can_create
      when 'update' then permission.can_update
      when 'delete' then permission.can_delete
      else false
    end
    from public.allowed_menu_items() permission
    where permission.key = target_menu_key
  ), false);
$$;

grant execute on function public.allowed_menu_items() to authenticated;
grant execute on function public.has_menu_action(text, text) to authenticated;

alter table public.profiles
  add column if not exists religion_class_name text;

alter table public.leave_requests
  add column if not exists endorsement_status text not null default 'pending'
    check (endorsement_status in ('pending', 'endorsed', 'rejected')),
  add column if not exists endorsement_note text not null default '',
  add column if not exists endorsed_by uuid references public.profiles(id) on delete set null,
  add column if not exists approved_by uuid references public.profiles(id) on delete set null,
  add column if not exists approval_note text not null default '';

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
      or new.religion_class_name is distinct from old.religion_class_name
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

alter table public.student_course_registrations enable row level security;
grant select, insert, update, delete on public.student_course_registrations to authenticated;

drop policy if exists "course_registrations_read_related" on public.student_course_registrations;
create policy "course_registrations_read_related" on public.student_course_registrations
  for select to authenticated using (
    public.is_admin()
    or student_id = (select auth.uid())
    or public.can_access_student(student_id)
  );
drop policy if exists "course_registrations_admin_create" on public.student_course_registrations;
create policy "course_registrations_admin_create" on public.student_course_registrations
  for insert to authenticated with check (
    public.is_admin() or public.has_menu_action('curriculum', 'create')
  );
drop policy if exists "course_registrations_admin_update" on public.student_course_registrations;
create policy "course_registrations_admin_update" on public.student_course_registrations
  for update to authenticated
  using (public.is_admin() or public.has_menu_action('curriculum', 'update'))
  with check (public.is_admin() or public.has_menu_action('curriculum', 'update'));
drop policy if exists "course_registrations_admin_delete" on public.student_course_registrations;
create policy "course_registrations_admin_delete" on public.student_course_registrations
  for delete to authenticated using (
    public.is_admin() or public.has_menu_action('curriculum', 'delete')
  );

drop policy if exists "subjects_admin_manage" on public.subjects;
drop policy if exists "subjects_create" on public.subjects;
drop policy if exists "subjects_update" on public.subjects;
drop policy if exists "subjects_delete" on public.subjects;
create policy "subjects_create" on public.subjects for insert to authenticated
  with check (public.is_admin() or public.has_menu_action('curriculum', 'create'));
create policy "subjects_update" on public.subjects for update to authenticated
  using (public.is_admin() or public.has_menu_action('curriculum', 'update'))
  with check (public.is_admin() or public.has_menu_action('curriculum', 'update'));
create policy "subjects_delete" on public.subjects for delete to authenticated
  using (public.is_admin() or public.has_menu_action('curriculum', 'delete'));

drop policy if exists "taught_subjects_admin_manage" on public.taught_subjects;
drop policy if exists "taught_subjects_create" on public.taught_subjects;
drop policy if exists "taught_subjects_update" on public.taught_subjects;
drop policy if exists "taught_subjects_delete" on public.taught_subjects;
create policy "taught_subjects_create" on public.taught_subjects for insert to authenticated
  with check (public.is_admin() or public.has_menu_action('curriculum', 'create'));
create policy "taught_subjects_update" on public.taught_subjects for update to authenticated
  using (public.is_admin() or public.has_menu_action('curriculum', 'update'))
  with check (public.is_admin() or public.has_menu_action('curriculum', 'update'));
create policy "taught_subjects_delete" on public.taught_subjects for delete to authenticated
  using (public.is_admin() or public.has_menu_action('curriculum', 'delete'));

drop policy if exists "learning_plans_admin_manage" on public.class_learning_plans;
drop policy if exists "learning_plans_create" on public.class_learning_plans;
drop policy if exists "learning_plans_update" on public.class_learning_plans;
drop policy if exists "learning_plans_delete" on public.class_learning_plans;
create policy "learning_plans_create" on public.class_learning_plans for insert to authenticated
  with check (public.is_admin() or public.has_menu_action('curriculum', 'create'));
create policy "learning_plans_update" on public.class_learning_plans for update to authenticated
  using (public.is_admin() or public.has_menu_action('curriculum', 'update'))
  with check (public.is_admin() or public.has_menu_action('curriculum', 'update'));
create policy "learning_plans_delete" on public.class_learning_plans for delete to authenticated
  using (public.is_admin() or public.has_menu_action('curriculum', 'delete'));

drop policy if exists "schedules_admin_manage" on public.class_schedules;
drop policy if exists "schedules_create" on public.class_schedules;
drop policy if exists "schedules_update" on public.class_schedules;
drop policy if exists "schedules_delete" on public.class_schedules;
create policy "schedules_create" on public.class_schedules for insert to authenticated
  with check (public.is_admin() or public.has_menu_action('manage_schedules', 'create'));
create policy "schedules_update" on public.class_schedules for update to authenticated
  using (public.is_admin() or public.has_menu_action('manage_schedules', 'update'))
  with check (public.is_admin() or public.has_menu_action('manage_schedules', 'update'));
create policy "schedules_delete" on public.class_schedules for delete to authenticated
  using (public.is_admin() or public.has_menu_action('manage_schedules', 'delete'));

drop policy if exists "announcements_admin_manage" on public.announcements;
drop policy if exists "announcements_create" on public.announcements;
drop policy if exists "announcements_update" on public.announcements;
drop policy if exists "announcements_delete" on public.announcements;
create policy "announcements_create" on public.announcements for insert to authenticated
  with check (public.is_admin() or public.has_menu_action('announcements', 'create'));
create policy "announcements_update" on public.announcements for update to authenticated
  using (public.is_admin() or public.has_menu_action('announcements', 'update'))
  with check (public.is_admin() or public.has_menu_action('announcements', 'update'));
create policy "announcements_delete" on public.announcements for delete to authenticated
  using (public.is_admin() or public.has_menu_action('announcements', 'delete'));

create or replace function public.protect_leave_request_approval()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  settings jsonb;
  actor uuid := (select auth.uid());
begin
  if public.is_admin() then
    return new;
  end if;

  select admin_settings into settings from public.school_settings where id = 1;

  if actor::text = settings->>'leaveEndorserId'
    and old.status = 'pending'
    and old.endorsement_status = 'pending'
    and exists (select 1 from public.profiles requester where requester.id = old.requester_id and requester.role = 'teacher')
    and new.id = old.id
    and new.requester_id = old.requester_id
    and new.student_id is not distinct from old.student_id
    and new.leave_type = old.leave_type
    and new.start_date = old.start_date
    and new.end_date = old.end_date
    and new.reason = old.reason
    and new.approved_by is not distinct from old.approved_by
    and new.approval_note = old.approval_note
    and new.reviewed_by is not distinct from old.reviewed_by
    and new.reviewer_note = old.reviewer_note
    and new.created_at = old.created_at
    and new.status in ('pending', 'rejected')
    and new.endorsement_status in ('endorsed', 'rejected')
    and new.endorsed_by = actor then
    return new;
  end if;

  if actor::text = settings->>'leaveApproverId'
    and old.status = 'pending'
    and old.endorsement_status = 'endorsed'
    and exists (select 1 from public.profiles requester where requester.id = old.requester_id and requester.role = 'teacher')
    and new.id = old.id
    and new.requester_id = old.requester_id
    and new.student_id is not distinct from old.student_id
    and new.leave_type = old.leave_type
    and new.start_date = old.start_date
    and new.end_date = old.end_date
    and new.reason = old.reason
    and new.endorsement_status = old.endorsement_status
    and new.endorsement_note = old.endorsement_note
    and new.endorsed_by is not distinct from old.endorsed_by
    and new.reviewed_by is not distinct from old.reviewed_by
    and new.reviewer_note = old.reviewer_note
    and new.created_at = old.created_at
    and new.status in ('approved', 'rejected')
    and new.approved_by = actor then
    return new;
  end if;

  raise exception 'Not authorized to review this leave request';
end;
$$;

drop trigger if exists leave_requests_protect_approval on public.leave_requests;
create trigger leave_requests_protect_approval
  before update on public.leave_requests
  for each row execute function public.protect_leave_request_approval();

drop policy if exists "leave_requests_read_related" on public.leave_requests;
create policy "leave_requests_read_related" on public.leave_requests for select to authenticated
  using (
    requester_id = (select auth.uid())
    or public.is_admin()
    or (student_id is not null and public.can_access_student(student_id))
    or exists (
      select 1 from public.school_settings settings
      where settings.id = 1
        and (
          (
            settings.admin_settings->>'leaveEndorserId' = (select auth.uid())::text
            and public.has_menu_action('leave_requests', 'view')
          )
          or (
            settings.admin_settings->>'leaveApproverId' = (select auth.uid())::text
            and public.has_menu_action('leave_requests', 'view')
          )
        )
    )
  );
drop policy if exists "leave_requests_create_self" on public.leave_requests;
create policy "leave_requests_create_self" on public.leave_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and public.has_menu_action('submit_leave', 'create')
    and (student_id is null or public.can_access_student(student_id))
  );
drop policy if exists "leave_requests_admin_review" on public.leave_requests;
create policy "leave_requests_admin_review" on public.leave_requests for update to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.school_settings settings
      where settings.id = 1 and (
        (settings.admin_settings->>'leaveEndorserId' = (select auth.uid())::text
          and status = 'pending' and endorsement_status = 'pending'
          and public.has_menu_action('leave_requests', 'update'))
        or (settings.admin_settings->>'leaveApproverId' = (select auth.uid())::text
          and status = 'pending' and endorsement_status = 'endorsed'
          and public.has_menu_action('leave_requests', 'update'))
      )
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1 from public.school_settings settings
      where settings.id = 1 and (
        (settings.admin_settings->>'leaveEndorserId' = (select auth.uid())::text
          and endorsed_by = (select auth.uid())
          and endorsement_status in ('endorsed', 'rejected')
          and public.has_menu_action('leave_requests', 'update'))
        or (settings.admin_settings->>'leaveApproverId' = (select auth.uid())::text
          and approved_by = (select auth.uid())
          and status in ('approved', 'rejected')
          and public.has_menu_action('leave_requests', 'update'))
      )
    )
  );
drop policy if exists "leave_requests_admin_delete" on public.leave_requests;
drop policy if exists "leave_requests_delete_own_pending" on public.leave_requests;
create policy "leave_requests_delete_own_pending" on public.leave_requests for delete to authenticated
  using (public.is_admin() or (requester_id = (select auth.uid()) and status = 'pending' and endorsement_status = 'pending'));

commit;
