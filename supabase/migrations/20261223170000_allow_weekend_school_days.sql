begin;

alter table public.class_schedules
  drop constraint if exists class_schedules_weekday_check;

alter table public.class_schedules
  add constraint class_schedules_weekday_check
  check (weekday in ('จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'));

commit;
