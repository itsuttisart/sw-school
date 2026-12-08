begin;

-- Promote the built-in admin profile after its Auth user is created in Supabase.
update public.profiles
set role = 'admin', username = 'admin'
where email = 'alias-61646d696e@login.sw-school.invalid';

-- Keep the built-in admin account able to manage all menu permissions.
insert into public.role_menu_permissions (role, menu_key, allowed)
select 'admin'::public.app_role, key, true
from public.menu_items
on conflict (role, menu_key) do update set allowed = true;

-- Initial rollout: no teacher, student, or parent menu permissions until admin enables them.
update public.role_menu_permissions
set allowed = false
where role in ('teacher', 'student', 'parent');

insert into public.role_menu_permissions (role, menu_key, allowed)
select role.role, menu.key, false
from (values ('teacher'::public.app_role), ('student'), ('parent')) as role(role)
cross join public.menu_items menu
on conflict (role, menu_key) do update set allowed = false;

-- Admin policy for every existing data table; service_role remains unrestricted.
do $$
declare
  policy_record record;
begin
  for policy_record in
    select tablename
    from pg_tables
    where schemaname = 'public'
  loop
    execute format('alter table public.%I enable row level security', policy_record.tablename);
    execute format(
      'drop policy if exists "admin_full_access_%s" on public.%I',
      policy_record.tablename,
      policy_record.tablename
    );
    execute format(
      'create policy "admin_full_access_%s" on public.%I for all to authenticated '
      'using (public.is_admin()) with check (public.is_admin())',
      policy_record.tablename,
      policy_record.tablename
    );
  end loop;
end
$$;

commit;
