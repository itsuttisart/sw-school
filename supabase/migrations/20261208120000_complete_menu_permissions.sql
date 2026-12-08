begin;

create table if not exists public.menu_items (
  key text primary key,
  label text not null,
  route text,
  icon text,
  section text not null default '',
  sort_order integer not null default 0,
  active boolean not null default true
);

create table if not exists public.role_menu_permissions (
  role public.app_role not null,
  menu_key text not null references public.menu_items(key) on delete cascade,
  allowed boolean not null default true,
  primary key (role, menu_key)
);

alter table public.menu_items enable row level security;
alter table public.role_menu_permissions enable row level security;

drop policy if exists "menu_items_read_authenticated" on public.menu_items;
create policy "menu_items_read_authenticated" on public.menu_items
  for select to authenticated using (active);

drop policy if exists "menu_items_admin_manage" on public.menu_items;
create policy "menu_items_admin_manage" on public.menu_items
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "role_menu_permissions_read_authenticated" on public.role_menu_permissions;
create policy "role_menu_permissions_read_authenticated" on public.role_menu_permissions
  for select to authenticated using (true);

drop policy if exists "role_menu_permissions_admin_manage" on public.role_menu_permissions;
create policy "role_menu_permissions_admin_manage" on public.role_menu_permissions
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

insert into public.menu_items (key, label, route, section, sort_order) values
  ('dashboard', 'Dashboard', 'dashboard', 'หลัก', 10),
  ('manage_students', 'จัดการนักเรียน', 'จัดการนักเรียน', 'จัดการข้อมูลผู้ใช้', 20),
  ('manage_teachers', 'จัดการครู', 'จัดการครู', 'จัดการข้อมูลผู้ใช้', 30),
  ('manage_parents', 'จัดการผู้ปกครอง', 'จัดการผู้ปกครอง', 'จัดการข้อมูลผู้ใช้', 40),
  ('manage_classes', 'จัดการห้องเรียน', 'จัดการห้องเรียน', 'จัดการข้อมูลผู้ใช้', 45),
  ('curriculum', 'ระบบหลักสูตร (ทั้งหมด)', 'ระบบหลักสูตร (ทั้งหมด)', 'ข้อมูลโรงเรียน', 50),
  ('manage_schedules', 'จัดการตารางเรียน/สอน', 'จัดการตารางเรียน/สอน', 'ข้อมูลโรงเรียน', 60),
  ('finance', 'ระบบการเงิน', 'ระบบการเงิน', 'ระบบจัดการ', 70),
  ('inventory', 'ระบบพัสดุ', 'ระบบพัสดุ', 'ระบบจัดการ', 80),
  ('student_affairs', 'ระบบกิจการนักเรียน', 'ระบบกิจการนักเรียน', 'ระบบจัดการ', 90),
  ('leave_requests', 'คำขอลา', 'คำขอลา', 'ระบบจัดการ', 100),
  ('maintenance', 'แจ้งซ่อมแซม', 'แจ้งซ่อมแซม', 'ระบบจัดการ', 110),
  ('documents', 'ระบบสารบรรณ', 'ระบบสารบรรณ', 'งานสารบรรณและประกาศ', 120),
  ('archive', 'คลังเอกสาร', 'คลังเอกสาร', 'งานสารบรรณและประกาศ', 130),
  ('announcements', 'ระบบประกาศ', 'ระบบประกาศ', 'งานสารบรรณและประกาศ', 140),
  ('popups', 'จัดการป็อปอัพ', 'จัดการป็อปอัพ', 'งานสารบรรณและประกาศ', 150),
  ('settings', 'ตั้งค่าระบบ', 'ตั้งค่าระบบ', 'ตั้งค่า', 160),
  ('staff_attendance', 'ลงเวลาปฏิบัติงาน', 'ลงเวลาปฏิบัติงาน', 'ระบบหลัก', 170),
  ('teacher_schedule', 'ตารางสอน', 'ตารางสอน', 'ระบบหลัก', 180),
  ('subject_attendance', 'เช็คชื่อ', 'เช็คชื่อ', 'ระบบหลัก', 190),
  ('prayer_attendance', 'เช็คชื่อละหมาด', 'เช็คชื่อละหมาด', 'ระบบหลัก', 200),
  ('grading', 'บันทึกคะแนน', 'บันทึกคะแนน', 'ระบบหลัก', 210),
  ('scan_attendance', 'สแกนมาโรงเรียน', 'สแกนมาโรงเรียน', 'งานที่ปรึกษา', 220),
  ('student_list', 'รายชื่อนักเรียน', 'รายชื่อนักเรียน', 'งานที่ปรึกษา', 230),
  ('student_info', 'ข้อมูลนักเรียน', 'ข้อมูลนักเรียน', 'งานที่ปรึกษา', 240),
  ('parent_info', 'ข้อมูลผู้ปกครอง', 'ข้อมูลผู้ปกครอง', 'งานที่ปรึกษา', 250),
  ('parent_chat', 'แชทกับผู้ปกครอง', 'แชทกับผู้ปกครอง', 'งานที่ปรึกษา', 260),
  ('student_profile', 'ข้อมูลส่วนตัว', 'ข้อมูลส่วนตัว', 'ข้อมูลและเอกสาร', 270),
  ('student_documents', 'เอกสาร', 'เอกสาร', 'ข้อมูลและเอกสาร', 280),
  ('student_activities', 'กิจกรรม/ผลงาน', 'กิจกรรม/ผลงาน', 'ข้อมูลและเอกสาร', 290),
  ('student_schedule', 'ตารางเรียน', 'ตารางเรียน', 'การเรียน', 300),
  ('student_attendance', 'การเข้าเรียน', 'การเข้าเรียน', 'การเรียน', 310),
  ('homework', 'การบ้าน', 'การบ้าน', 'การเรียน', 320),
  ('submit_leave', 'ยื่นลา', 'ยื่นลา', 'การเรียน', 330),
  ('scores', 'คะแนน', 'คะแนน', 'ผลการศึกษา', 340),
  ('grades', 'ผลการเรียน', 'ผลการเรียน', 'ผลการศึกษา', 350),
  ('news', 'ข่าวสาร', 'ข่าวสาร', 'ข่าวสารและกิจกรรม', 360),
  ('calendar', 'ปฏิทินกิจกรรม', 'ปฏิทินกิจกรรม', 'ข่าวสารและกิจกรรม', 370),
  ('notifications', 'แจ้งเตือน', 'แจ้งเตือน', 'ข่าวสารและกิจกรรม', 380),
  ('children', 'ข้อมูลบุตร', 'ข้อมูลบุตร', 'ข้อมูลบุตร', 390),
  ('child_attendance', 'การมาเรียน', 'การมาเรียน', 'ข้อมูลบุตร', 400),
  ('teacher_chat', 'แชทกับครูที่ปรึกษา', 'แชทกับครูที่ปรึกษา', 'ข่าวสารและการติดต่อ', 410)
on conflict (key) do update set
  label = excluded.label,
  route = excluded.route,
  section = excluded.section,
  sort_order = excluded.sort_order,
  active = true;

insert into public.role_menu_permissions (role, menu_key, allowed)
select role, key, true
from (
  values
    ('admin'::public.app_role, 'dashboard'),
    ('admin'::public.app_role, 'manage_students'), ('admin'::public.app_role, 'manage_teachers'),
    ('admin'::public.app_role, 'manage_parents'), ('admin'::public.app_role, 'curriculum'),
    ('admin'::public.app_role, 'manage_schedules'), ('admin'::public.app_role, 'finance'),
    ('admin'::public.app_role, 'inventory'), ('admin'::public.app_role, 'student_affairs'),
    ('admin'::public.app_role, 'leave_requests'), ('admin'::public.app_role, 'maintenance'),
    ('admin'::public.app_role, 'documents'), ('admin'::public.app_role, 'archive'),
    ('admin'::public.app_role, 'announcements'), ('admin'::public.app_role, 'popups'),
    ('admin'::public.app_role, 'settings'),
    ('teacher'::public.app_role, 'dashboard'), ('teacher'::public.app_role, 'staff_attendance'),
    ('teacher'::public.app_role, 'teacher_schedule'), ('teacher'::public.app_role, 'subject_attendance'),
    ('teacher'::public.app_role, 'prayer_attendance'), ('teacher'::public.app_role, 'grading'),
    ('teacher'::public.app_role, 'scan_attendance'), ('teacher'::public.app_role, 'student_list'),
    ('teacher'::public.app_role, 'student_info'), ('teacher'::public.app_role, 'parent_info'),
    ('teacher'::public.app_role, 'parent_chat'), ('teacher'::public.app_role, 'submit_leave'),
    ('student'::public.app_role, 'dashboard'), ('student'::public.app_role, 'student_profile'),
    ('student'::public.app_role, 'student_documents'), ('student'::public.app_role, 'student_activities'),
    ('student'::public.app_role, 'student_schedule'), ('student'::public.app_role, 'student_attendance'),
    ('student'::public.app_role, 'homework'), ('student'::public.app_role, 'submit_leave'),
    ('student'::public.app_role, 'scores'), ('student'::public.app_role, 'grades'),
    ('student'::public.app_role, 'news'), ('student'::public.app_role, 'calendar'),
    ('student'::public.app_role, 'notifications'),
    ('parent'::public.app_role, 'dashboard'), ('parent'::public.app_role, 'children'),
    ('parent'::public.app_role, 'child_attendance'), ('parent'::public.app_role, 'student_schedule'),
    ('parent'::public.app_role, 'homework'), ('parent'::public.app_role, 'scores'),
    ('parent'::public.app_role, 'grades'), ('parent'::public.app_role, 'news'),
    ('parent'::public.app_role, 'calendar'), ('parent'::public.app_role, 'teacher_chat'),
    ('parent'::public.app_role, 'submit_leave'), ('parent'::public.app_role, 'notifications')
) as permissions(role, key)
on conflict (role, menu_key) do update set allowed = true;

insert into public.role_menu_permissions (role, menu_key, allowed)
select 'admin'::public.app_role, key, true
from public.menu_items
on conflict (role, menu_key) do update set allowed = true;

create or replace function public.allowed_menu_items()
returns table (
  key text,
  label text,
  route text,
  section text,
  sort_order integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select mi.key, mi.label, mi.route, mi.section, mi.sort_order
  from public.menu_items mi
  join public.role_menu_permissions rmp
    on rmp.menu_key = mi.key
   and rmp.role = public.current_app_role()
   and rmp.allowed
  where mi.active
  order by mi.sort_order;
$$;

grant execute on function public.allowed_menu_items() to authenticated;

commit;
