import React, { FormEvent, useEffect, useState } from 'react';
import { CalendarDays, Pencil, Plus, Trash2, Wand2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import Swal from 'sweetalert2';
import { useSchoolData } from '@/lib/useSchoolData';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { loadAdminSettings } from '@/lib/schoolStore';
import { useMenuPermission } from '@/lib/menuPermissions';

type ScheduleEntry = {
  id: string;
  day: string;
  period: number;
  className: string;
  subjectId: string | null;
  subject: string;
  teacherId: string | null;
  teacher: string;
};

type ScheduleDraft = Omit<ScheduleEntry, 'id'>;

const DEFAULT_DAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'];
type Option = { id: string; name: string };
type PeriodOption = { id: number; time: string };

const emptyDraft = (className: string, teacher?: Option, subject?: Option, day = DEFAULT_DAYS[0], period = 1): ScheduleDraft => ({
  day,
  period,
  className,
  subjectId: subject?.id || null,
  subject: subject?.name || '',
  teacherId: teacher?.id || null,
  teacher: teacher?.name || '',
});

export function AdminManageSchedules() {
  const { users } = useSchoolData();
  const permission = useMenuPermission('manage_schedules');
  const [classOptions, setClassOptions] = useState<string[]>([]);
  const [subjectOptions, setSubjectOptions] = useState<Option[]>([]);
  const [workingDays, setWorkingDays] = useState(DEFAULT_DAYS);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const teacherOptions = users.filter(user => user.role === 'teacher').map(user => ({ id: user.id, name: user.name }));
  const [viewMode, setViewMode] = useState<'class' | 'teacher' | 'setup'>('class');
  const [entries, setEntries] = useState<ScheduleEntry[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<ScheduleDraft>(() => emptyDraft(''));

  useEffect(() => {
    const loadScheduleData = async () => {
      if (!isSupabaseConfigured || !supabase) return;
      const [scheduleResult, periodResult, classResult, subjectResult, settings] = await Promise.all([
        supabase.from('class_schedules').select('*'),
        supabase.from('school_periods').select('*').eq('active', true).order('period_number'),
        supabase.from('school_classes').select('class_name').eq('active', true).order('class_name'),
        supabase.from('subjects').select('id,name').eq('active', true).order('name'),
        loadAdminSettings<{ workingDays: string[] }>({ workingDays: DEFAULT_DAYS }),
      ]);
      const failed = [scheduleResult, periodResult, classResult, subjectResult].find(result => result.error);
      if (failed?.error) {
        Swal.fire('โหลดข้อมูลตารางไม่สำเร็จ', failed.error.message, 'error');
        return;
      }
      setEntries((scheduleResult.data || []).map(row => ({
        id: row.id,
        day: row.weekday,
        period: row.period_number,
        className: row.class_name,
        subjectId: row.subject_id,
        subject: row.subject_name,
        teacherId: row.teacher_id,
        teacher: row.teacher_name
      })));
      setPeriods((periodResult.data || []).map(row => ({
        id: row.period_number,
        time: `${row.starts_at.slice(0, 5)}-${row.ends_at.slice(0, 5)}`,
      })));
      setWorkingDays(Array.isArray(settings.workingDays) && settings.workingDays.length ? settings.workingDays : DEFAULT_DAYS);
      const classes = new Set<string>((classResult.data || []).map(row => row.class_name));
      users.filter(user => user.role === 'student').forEach(user => {
        if (user.class) classes.add(user.class);
        if (user.religionClass) classes.add(user.religionClass);
      });
      setClassOptions([...classes].sort());
      setSubjectOptions((subjectResult.data || []) as Option[]);
    };
    void loadScheduleData().catch(error => Swal.fire('โหลดข้อมูลตารางไม่สำเร็จ', error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ', 'error'));
  }, [users]);

  useEffect(() => {
    if (!classOptions.includes(selectedClass)) setSelectedClass(classOptions[0] || '');
  }, [classOptions, selectedClass]);
  useEffect(() => {
    if (!teacherOptions.some(teacher => teacher.id === selectedTeacher)) setSelectedTeacher(teacherOptions[0]?.id || '');
  }, [teacherOptions, selectedTeacher]);

  const visibleEntries = entries.filter(entry =>
    viewMode === 'class'
      ? entry.className === selectedClass
      : entry.teacherId === selectedTeacher || (!entry.teacherId && entry.teacher === teacherOptions.find(item => item.id === selectedTeacher)?.name)
  );

  const openEditor = (entry?: ScheduleEntry, day = workingDays[0] || DEFAULT_DAYS[0], period = periods[0]?.id || 1) => {
    if (!entry && (!selectedClass || !teacherOptions.length || !subjectOptions.length || !periods.length || !workingDays.length)) {
      Swal.fire('ยังจัดตารางไม่ได้', 'กรุณากำหนดห้องเรียน ครูผู้สอน รายวิชา คาบ และวันเรียนก่อน', 'warning');
      return;
    }
    setEditingId(entry?.id || null);
    const teacher = entry ? teacherOptions.find(item => item.id === entry.teacherId) : teacherOptions.find(item => item.id === selectedTeacher);
    const subject = entry ? subjectOptions.find(item => item.id === entry.subjectId) : subjectOptions[0];
    setDraft(entry ? { ...entry } : emptyDraft(selectedClass, teacher, subject, day, period));
    setIsEditorOpen(true);
  };

  const saveEntry = async (event: FormEvent) => {
    event.preventDefault();
    if (editingId ? !permission.canUpdate : !permission.canCreate) return;
    if (!draft.day || !draft.className || !draft.subjectId || !draft.subject || !draft.teacherId || !draft.teacher || !periods.some(period => period.id === Number(draft.period))) {
      Swal.fire('ข้อมูลตารางไม่ครบ', 'กรุณาเลือกวัน คาบ ห้องเรียน วิชา และผู้สอนจากข้อมูลในระบบ', 'warning');
      return;
    }
    const conflict = entries.find(entry => entry.id !== editingId && entry.day === draft.day && entry.period === Number(draft.period) && (
      entry.className === draft.className || Boolean(draft.teacherId && entry.teacherId === draft.teacherId)
    ));
    if (conflict) {
      Swal.fire('เวลาซ้ำ', 'ห้องเรียนหรือผู้สอนมีคาบเรียนในช่วงเวลานี้แล้ว', 'warning');
      return;
    }

    if (!isSupabaseConfigured || !supabase) { Swal.fire('บันทึกไม่สำเร็จ', 'ยังไม่ได้เชื่อมต่อ Supabase', 'error'); return; }
    const payload = { weekday: draft.day, period_number: Number(draft.period), class_name: draft.className, subject_id: draft.subjectId, subject_name: draft.subject, teacher_name: draft.teacher, teacher_id: draft.teacherId };
    if (editingId) {
      const { error } = await supabase.from('class_schedules').update(payload).eq('id', editingId);
      if (error) { Swal.fire('บันทึกไม่สำเร็จ', error.message, 'error'); return; }
      setEntries(current => current.map(entry => entry.id === editingId ? { ...draft, period: Number(draft.period), id: editingId } : entry));
    } else {
      const { data, error } = await supabase.from('class_schedules').insert(payload).select('*').single();
      if (error) { Swal.fire('บันทึกไม่สำเร็จ', error.message, 'error'); return; }
      setEntries(current => [...current, { ...draft, period: Number(draft.period), id: data.id }]);
    }
    setIsEditorOpen(false);
    Swal.fire({ icon: 'success', title: 'บันทึกตารางแล้ว', timer: 1200, showConfirmButton: false });
  };

  const deleteEntry = async () => {
    if (!editingId || !supabase || !permission.canDelete) return;
    const { error } = await supabase.from('class_schedules').delete().eq('id', editingId);
    if (error) { Swal.fire('ลบไม่สำเร็จ', error.message, 'error'); return; }
    setEntries(current => current.filter(entry => entry.id !== editingId));
    setIsEditorOpen(false);
  };

  const autoFillClass = async () => {
    if (!permission.canCreate || !permission.canUpdate || !permission.canDelete || !selectedClass || !subjectOptions.length || !teacherOptions.length || !periods.length || !workingDays.length) {
      Swal.fire('จัดตารางไม่สำเร็จ', 'ต้องมีสิทธิ์เพิ่ม แก้ไข และลบ พร้อมตั้งค่าวิชา ครู คาบ และวันเรียนก่อน', 'warning');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      Swal.fire('จัดตารางไม่สำเร็จ', 'ยังไม่ได้เชื่อมต่อ Supabase', 'error');
      return;
    }
    const result = await Swal.fire({
      title: 'จัดตารางอัตโนมัติ?',
      text: `จะเขียนทับตารางของห้อง ${selectedClass} โดยใช้ข้อมูลวิชา ครู คาบ และวันเรียนที่ตั้งไว้`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'จัดตาราง',
      cancelButtonText: 'ยกเลิก'
    });
    if (!result.isConfirmed) return;

    const otherEntries = entries.filter(entry => entry.className !== selectedClass);
    const generated: ScheduleDraft[] = [];
    for (const day of workingDays) {
      for (const period of periods) {
        const occupiedTeacherIds = new Set(otherEntries
          .filter(entry => entry.day === day && entry.period === period.id)
          .flatMap(entry => {
            if (entry.teacherId) return [entry.teacherId];
            const legacyTeacher = teacherOptions.find(teacher => teacher.name === entry.teacher);
            return legacyTeacher ? [legacyTeacher.id] : [];
          }));
        const teacher = teacherOptions.find(option => !occupiedTeacherIds.has(option.id));
        if (!teacher) {
          Swal.fire('จัดตารางไม่สำเร็จ', `ไม่มีครูว่างในวัน${day} คาบ ${period.id}`, 'warning');
          return;
        }
        const subject = subjectOptions[generated.length % subjectOptions.length];
        generated.push({
          day,
          period: period.id,
          className: selectedClass,
          subjectId: subject.id,
          subject: subject.name,
          teacherId: teacher.id,
          teacher: teacher.name,
        });
      }
    }
    const rows = generated.map(entry => ({ weekday: entry.day, period_number: entry.period, class_name: entry.className, subject_id: entry.subjectId, subject_name: entry.subject, teacher_id: entry.teacherId, teacher_name: entry.teacher }));
    const { data, error } = await supabase.from('class_schedules').upsert(rows, { onConflict: 'weekday,period_number,class_name' }).select('*');
    if (error) { Swal.fire('จัดตารางไม่สำเร็จ', error.message, 'error'); return; }
    const activeSlots = new Set(generated.map(entry => `${entry.day}:${entry.period}`));
    const obsoleteIds = entries
      .filter(entry => entry.className === selectedClass && !activeSlots.has(`${entry.day}:${entry.period}`))
      .map(entry => entry.id);
    let cleanupFailed = false;
    if (obsoleteIds.length) {
      const { error: cleanupError } = await supabase.from('class_schedules').delete().in('id', obsoleteIds);
      if (cleanupError) {
        cleanupFailed = true;
        Swal.fire('บันทึกตารางแล้ว แต่ลบคาบเก่าไม่สำเร็จ', cleanupError.message, 'warning');
      }
    }
    const obsoleteIdSet = new Set(obsoleteIds);
    setEntries(current => [...current.filter(entry => (cleanupFailed || !obsoleteIdSet.has(entry.id)) && !(entry.className === selectedClass && activeSlots.has(`${entry.day}:${entry.period}`))), ...(data || []).map(row => ({
      id: row.id,
      day: row.weekday,
      period: row.period_number,
      className: row.class_name,
      subjectId: row.subject_id,
      subject: row.subject_name,
      teacherId: row.teacher_id,
      teacher: row.teacher_name,
    }))]);
    if (!cleanupFailed) {
      Swal.fire({ icon: 'success', title: 'จัดตารางตามคาบและวันเรียนแล้ว', timer: 1500, showConfirmButton: false });
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:rounded-3xl md:p-8">
      <header className="mb-6">
        <h2 className="flex items-center gap-2 text-xl font-bold text-slate-800 md:text-2xl">
          <CalendarDays className="shrink-0 text-emerald-600" /> ตารางเรียนและตารางสอน
        </h2>
        <p className="mt-1 text-sm text-slate-500">ตารางอ้างอิงคาบ วันเรียน ห้อง วิชา และครูจากข้อมูลในระบบ</p>
      </header>

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="มุมมองตาราง">
        {([
          ['class', 'ตามห้องเรียน'],
          ['teacher', 'ตามบุคลากร'],
          ['setup', 'รายการคาบเรียน']
        ] as const).map(([mode, label]) => (
          <button key={mode} type="button" role="tab" aria-selected={viewMode === mode} onClick={() => setViewMode(mode)} className={`rounded-lg px-4 py-2 text-sm font-bold ${viewMode === mode ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        {viewMode === 'class' && (
          <label className="w-full text-sm font-semibold text-slate-700 sm:max-w-xs">ห้องเรียน
            <select value={selectedClass} onChange={event => setSelectedClass(event.target.value)} className="mt-1 block h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
              {classOptions.map(className => <option key={className}>{className}</option>)}
            </select>
          </label>
        )}
        {viewMode === 'teacher' && (
          <label className="w-full text-sm font-semibold text-slate-700 sm:max-w-xs">ผู้สอน
            <select value={selectedTeacher} onChange={event => setSelectedTeacher(event.target.value)} className="mt-1 block h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
              {teacherOptions.map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}
            </select>
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          {viewMode === 'class' && permission.canCreate && permission.canUpdate && permission.canDelete && <Button type="button" variant="outline" onClick={autoFillClass}><Wand2 size={16} className="mr-2" />จัดอัตโนมัติ</Button>}
          {viewMode !== 'setup' && permission.canCreate && <Button type="button" onClick={() => openEditor()}><Plus size={17} className="mr-2" />เพิ่มคาบเรียน</Button>}
        </div>
      </div>

      {viewMode === 'setup' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-175 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold text-slate-600">
              <tr><th className="px-4 py-3">วัน</th><th className="px-4 py-3">เวลา</th><th className="px-4 py-3">ห้องเรียน</th><th className="px-4 py-3">รายวิชา</th><th className="px-4 py-3">ผู้สอน</th><th className="px-4 py-3">แก้ไข</th></tr>
            </thead>
            <tbody>
              {entries.map(entry => (
                <tr key={entry.id} className="border-t border-slate-100">
                  <td className="px-4 py-3">{entry.day}</td>
                  <td className="px-4 py-3">{periods.find(period => period.id === entry.period)?.time || `คาบ ${entry.period}`}</td>
                  <td className="px-4 py-3">{entry.className}</td><td className="px-4 py-3">{entry.subject}</td><td className="px-4 py-3">{entry.teacher}</td>
                  <td className="px-4 py-3">{permission.canUpdate && <Button type="button" size="sm" variant="ghost" aria-label={`แก้ไข ${entry.subject}`} onClick={() => openEditor(entry)}><Pencil size={16} /></Button>}</td>
                </tr>
              ))}
              {entries.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">ยังไม่มีคาบเรียน กด “เพิ่มคาบเรียน” จากมุมมองตารางเพื่อเริ่มต้น</td></tr>}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-225 border-collapse text-sm">
            <thead><tr><th className="sticky left-0 z-10 border border-slate-200 bg-slate-50 p-3 text-left">วัน / เวลา</th>{periods.map(period => <th key={period.id} className="border border-slate-200 bg-slate-50 p-3 text-center">{period.time}</th>)}</tr></thead>
            <tbody>{workingDays.map(day => (
              <tr key={day}>
                <th className="sticky left-0 z-10 border border-slate-200 bg-slate-50 p-3 text-left">{day}</th>
                {periods.map(period => {
                  const entry = visibleEntries.find(item => item.day === day && item.period === period.id);
                  return <td key={period.id} className="h-28 min-w-32 border border-slate-200 p-1 align-top">
                    {(entry ? permission.canUpdate : permission.canCreate) ? <button type="button" onClick={() => entry ? openEditor(entry) : openEditor(undefined, day, period.id)} aria-label={entry ? `แก้ไข ${entry.subject} ${day} ${period.time}` : `เพิ่มคาบ ${day} ${period.time}`} className={`flex h-full min-h-24 w-full flex-col items-start justify-center rounded-lg p-2 text-left ${entry ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100' : 'text-slate-400 hover:bg-slate-50 hover:text-emerald-700'}`}>
                      {entry ? <><span className="font-bold">{entry.subject}</span><span className="mt-1 text-xs">{viewMode === 'class' ? entry.teacher : entry.className}</span></> : <Plus size={18} />}
                    </button> : <div className={`flex h-full min-h-24 w-full flex-col items-start justify-center rounded-lg p-2 text-left ${entry ? 'bg-emerald-50 text-emerald-900' : 'text-slate-300'}`}>{entry && <><span className="font-bold">{entry.subject}</span><span className="mt-1 text-xs">{viewMode === 'class' ? entry.teacher : entry.className}</span></>}</div>}
                  </td>;
                })}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      {isEditorOpen && (
        <div className="fixed inset-0 z-60 flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-4" role="presentation" onClick={event => { if (event.target === event.currentTarget) setIsEditorOpen(false); }}>
          <form onSubmit={saveEntry} className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-lg sm:rounded-2xl sm:p-6" role="dialog" aria-modal="true" aria-labelledby="schedule-editor-title">
            <div className="mb-5 flex items-center justify-between">
              <h3 id="schedule-editor-title" className="text-lg font-bold text-slate-800">{editingId ? 'แก้ไขคาบเรียน' : 'เพิ่มคาบเรียน'}</h3>
              <button type="button" aria-label="ปิด" onClick={() => setIsEditorOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={20} /></button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold">วัน<select value={draft.day} onChange={event => setDraft({ ...draft, day: event.target.value })} className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">{workingDays.map(day => <option key={day}>{day}</option>)}</select></label>
              <label className="text-sm font-semibold">คาบ<select value={draft.period} onChange={event => setDraft({ ...draft, period: Number(event.target.value) })} className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">{periods.map(period => <option key={period.id} value={period.id}>{period.time}</option>)}</select></label>
              <label className="text-sm font-semibold">ห้องเรียน<select value={draft.className} onChange={event => setDraft({ ...draft, className: event.target.value })} className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">{classOptions.map(className => <option key={className}>{className}</option>)}</select></label>
              <label className="text-sm font-semibold">ผู้สอน<select value={draft.teacherId || ''} onChange={event => { const teacher = teacherOptions.find(item => item.id === event.target.value); setDraft({ ...draft, teacherId: teacher?.id || null, teacher: teacher?.name || '' }); }} className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">{teacherOptions.map(teacher => <option key={teacher.id} value={teacher.id}>{teacher.name}</option>)}</select></label>
              <label className="text-sm font-semibold sm:col-span-2">รายวิชา<select value={draft.subjectId || ''} onChange={event => { const subject = subjectOptions.find(item => item.id === event.target.value); setDraft({ ...draft, subjectId: subject?.id || null, subject: subject?.name || '' }); }} className="mt-1 h-11 w-full rounded-lg border border-slate-300 bg-white px-3">{subjectOptions.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></label>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              {editingId && permission.canDelete ? <Button type="button" variant="outline" onClick={deleteEntry} className="text-rose-600"><Trash2 size={16} className="mr-2" />ลบคาบ</Button> : <span />}
              <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setIsEditorOpen(false)}>ยกเลิก</Button><Button type="submit" disabled={editingId ? !permission.canUpdate : !permission.canCreate}>บันทึกคาบ</Button></div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
