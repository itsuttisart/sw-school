import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { BookMarked, BookOpen, CheckCircle2, ClipboardCheck, FileOutput, FileText, Plus, Search, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useMenuPermission } from '@/lib/menuPermissions';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { useSchoolData } from '@/lib/useSchoolData';
import Swal from 'sweetalert2';

type Subject = {
  id: string;
  code: string;
  name: string;
  category: 'general' | 'religion';
  type: string;
  credit: number;
  grade: string;
};
type Teacher = { id: string; name: string };
type TaughtSubject = { id: string; subjectId: string; term: string; teacherId: string };
type LearningPlan = { id: string; className: string; subjectId: string; term: string };
type Registration = { id: string; studentId: string; subjectId: string; className: string; type: 'general' | 'religion'; term: string };
type CurriculumContextType = {
  subjects: Subject[];
  setSubjects: React.Dispatch<React.SetStateAction<Subject[]>>;
  teachers: Teacher[];
  classes: string[];
  students: ReturnType<typeof useSchoolData>['users'];
  taughtSubjects: TaughtSubject[];
  setTaughtSubjects: React.Dispatch<React.SetStateAction<TaughtSubject[]>>;
  learningPlans: LearningPlan[];
  setLearningPlans: React.Dispatch<React.SetStateAction<LearningPlan[]>>;
  registrations: Registration[];
  setRegistrations: React.Dispatch<React.SetStateAction<Registration[]>>;
  term: string;
  setTerm: React.Dispatch<React.SetStateAction<string>>;
  loading: boolean;
  loadError: string;
  reload: () => Promise<void>;
};

const CurriculumContext = createContext<CurriculumContextType | null>(null);

function useCurriculum() {
  const context = useContext(CurriculumContext);
  if (!context) throw new Error('useCurriculum must be used within CurriculumProvider');
  return context;
}

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) throw new Error('ยังไม่ได้เชื่อมต่อ Supabase');
  return supabase;
}

const toSubject = (row: Record<string, unknown>): Subject => ({
  id: String(row.id),
  code: String(row.subject_code || ''),
  name: String(row.name || ''),
  category: row.category === 'religion' ? 'religion' : 'general',
  type: String(row.subject_type || 'พื้นฐาน'),
  credit: Number(row.credits || 0),
  grade: String(row.education_level || ''),
});

function CurriculumProvider({ children }: { children: React.ReactNode }) {
  const { users } = useSchoolData();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [taughtSubjects, setTaughtSubjects] = useState<TaughtSubject[]>([]);
  const [learningPlans, setLearningPlans] = useState<LearningPlan[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [term, setTerm] = useState('1/2569');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const reload = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setLoadError('ต้องเชื่อมต่อ Supabase เพื่อจัดการหลักสูตร');
      setLoading(false);
      return;
    }
    setLoading(true);
    const [subjectResult, teacherResult, classResult, taughtResult, planResult, registrationResult] = await Promise.all([
      supabase.from('subjects').select('*').eq('active', true).order('subject_code'),
      supabase.from('profiles').select('id,name').eq('role', 'teacher').order('name'),
      supabase.from('school_classes').select('class_name').eq('active', true).order('class_name'),
      supabase.from('taught_subjects').select('*').eq('term_label', term),
      supabase.from('class_learning_plans').select('*').eq('term_label', term),
      supabase.from('student_course_registrations').select('*').eq('term_label', term),
    ]);
    const failed = [subjectResult, teacherResult, classResult, taughtResult, planResult, registrationResult].find(result => result.error);
    if (failed?.error) {
      setLoadError(failed.error.message);
      setLoading(false);
      return;
    }
    setSubjects((subjectResult.data || []).map(row => toSubject(row as Record<string, unknown>)));
    setTeachers((teacherResult.data || []) as Teacher[]);
    const classNames = new Set<string>((classResult.data || []).map(row => row.class_name));
    users.filter(user => user.role === 'student').forEach(student => {
      if (student.class) classNames.add(student.class);
      if (student.religionClass) classNames.add(student.religionClass);
    });
    setClasses([...classNames].sort());
    setTaughtSubjects((taughtResult.data || []).map(row => ({ id: row.id, subjectId: row.subject_id, term: row.term_label, teacherId: row.teacher_id })));
    setLearningPlans((planResult.data || []).map(row => ({ id: row.id, className: row.class_name, subjectId: row.subject_id, term: row.term_label || term })));
    setRegistrations((registrationResult.data || []).map(row => ({
      id: row.id,
      studentId: row.student_id,
      subjectId: row.subject_id,
      className: row.class_name,
      type: row.enrollment_type,
      term: row.term_label,
    })));
    setLoadError('');
    setLoading(false);
  };

  useEffect(() => { void reload(); }, [term, users]);

  return (
    <CurriculumContext.Provider value={{
      subjects, setSubjects, teachers, classes, students: users, taughtSubjects, setTaughtSubjects,
      learningPlans, setLearningPlans, registrations, setRegistrations, term, setTerm, loading, loadError, reload,
    }}>
      {children}
    </CurriculumContext.Provider>
  );
}

export function AdminCurriculumSystem() {
  const [activeTab, setActiveTab] = useState('general');

  return (
    <CurriculumProvider>
      <div className="min-h-[80vh] rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <header className="mb-8 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-100 p-3 text-emerald-600"><BookOpen size={28} /></div>
          <div>
            <h2 className="text-2xl font-bold text-slate-800">ระบบจัดการหลักสูตร</h2>
            <p className="text-sm text-slate-500">จัดการรายวิชา แผนรายห้อง ผู้สอน และการลงทะเบียนในฐานข้อมูล</p>
          </div>
        </header>
        <div className="mb-8 flex flex-wrap gap-2 rounded-2xl border border-slate-100 bg-slate-50 p-2">
          {[
            { id: 'general', label: 'วิชาสามัญ', icon: BookOpen },
            { id: 'religion', label: 'วิชาศาสนา', icon: BookMarked },
            { id: 'taught', label: 'วิชาที่เปิดสอน', icon: Users },
            { id: 'plans', label: 'แผนรายห้อง', icon: FileText },
            { id: 'registration', label: 'ลงทะเบียนเรียน', icon: ClipboardCheck },
            { id: 'transcripts', label: 'เอกสาร ปพ.', icon: FileOutput },
          ].map(tab => (
            <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={`flex min-w-32 flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${activeTab === tab.id ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-200'}`}>
              <tab.icon size={16} />{tab.label}
            </button>
          ))}
        </div>
        <div className="min-h-[400px]">
          {activeTab === 'general' && <ManageSubjects category="general" />}
          {activeTab === 'religion' && <ManageSubjects category="religion" />}
          {activeTab === 'taught' && <ManageTaughtSubjects />}
          {activeTab === 'plans' && <ManageLearningPlans />}
          {activeTab === 'registration' && <ManageRegistration />}
          {activeTab === 'transcripts' && <ManageTranscripts />}
        </div>
      </div>
    </CurriculumProvider>
  );
}

function useWriteAccess() {
  const permission = useMenuPermission('curriculum');
  const canWrite = permission.canCreate || permission.canUpdate || permission.canDelete;
  return { permission, canWrite };
}

function ManageSubjects({ category }: { category: Subject['category'] }) {
  const { subjects, setSubjects, loading, loadError, reload } = useCurriculum();
  const { permission } = useWriteAccess();
  const [search, setSearch] = useState('');
  const [grade, setGrade] = useState('');
  const list = subjects.filter(subject => subject.category === category
    && (!grade || subject.grade === grade)
    && `${subject.code} ${subject.name} ${subject.grade}`.toLowerCase().includes(search.toLowerCase()));
  const grades = [...new Set(subjects.filter(subject => subject.category === category).map(subject => subject.grade).filter(Boolean))];

  const editSubject = async (subject?: Subject) => {
    const escaped = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char));
    const result = await Swal.fire({
      title: subject ? 'แก้ไขรายวิชา' : `เพิ่มรายวิชา${category === 'general' ? 'สามัญ' : 'ศาสนา'}`,
      html: `
        <input id="subject-code" class="swal2-input" placeholder="รหัสวิชา" value="${escaped(subject?.code || '')}">
        <input id="subject-name" class="swal2-input" placeholder="ชื่อวิชา" value="${escaped(subject?.name || '')}">
        <input id="subject-grade" class="swal2-input" placeholder="ระดับชั้น/ระดับศาสนา" value="${escaped(subject?.grade || grade)}">
        <select id="subject-type" class="swal2-select">
          ${['พื้นฐาน', 'เพิ่มเติม', 'กิจกรรมพัฒนาผู้เรียน'].map(type => `<option ${subject?.type === type ? 'selected' : ''}>${type}</option>`).join('')}
        </select>
        <input id="subject-credit" type="number" min="0" step="0.5" class="swal2-input" placeholder="หน่วยกิต" value="${subject?.credit ?? ''}">
      `,
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก',
      preConfirm: () => {
        const code = (document.getElementById('subject-code') as HTMLInputElement).value.trim();
        const name = (document.getElementById('subject-name') as HTMLInputElement).value.trim();
        const subjectGrade = (document.getElementById('subject-grade') as HTMLInputElement).value.trim();
        const type = (document.getElementById('subject-type') as HTMLSelectElement).value;
        const credit = Number((document.getElementById('subject-credit') as HTMLInputElement).value);
        if (!code || !name || !subjectGrade || !Number.isFinite(credit) || credit < 0) {
          Swal.showValidationMessage('กรุณากรอกรหัส ชื่อ ระดับชั้น และหน่วยกิตให้ถูกต้อง');
          return false;
        }
        return { subject_code: code, name, education_level: subjectGrade, subject_type: type, credits: credit, category };
      },
    });
    if (!result.isConfirmed || !result.value || !supabase) return;
    const response = subject
      ? await supabase.from('subjects').update(result.value).eq('id', subject.id).select('*').single()
      : await supabase.from('subjects').insert(result.value).select('*').single();
    if (response.error) {
      Swal.fire('บันทึกรายวิชาไม่สำเร็จ', response.error.message, 'error');
      return;
    }
    const saved = toSubject(response.data as Record<string, unknown>);
    setSubjects(current => subject ? current.map(item => item.id === saved.id ? saved : item) : [...current, saved]);
  };

  const deleteSubject = async (subject: Subject) => {
    const confirm = await Swal.fire({ title: `ลบวิชา ${subject.name}?`, text: 'รายการสอน แผนการเรียน และการลงทะเบียนที่อ้างอิงวิชานี้จะถูกลบด้วย', icon: 'warning', showCancelButton: true, confirmButtonText: 'ลบวิชา', cancelButtonText: 'ยกเลิก' });
    if (!confirm.isConfirmed || !supabase) return;
    const { error } = await supabase.from('subjects').delete().eq('id', subject.id);
    if (error) { Swal.fire('ลบวิชาไม่สำเร็จ', error.message, 'error'); return; }
    setSubjects(current => current.filter(item => item.id !== subject.id));
    await reload();
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h3 className="text-lg font-bold text-slate-700">รายวิชา{category === 'general' ? 'สามัญ' : 'ศาสนา/อิสลามศึกษา'}</h3>
        {permission.canCreate && <Button type="button" onClick={() => void editSubject()}><Plus size={18} className="mr-2" />เพิ่มรายวิชา</Button>}
      </div>
      {loadError && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{loadError}</p>}
      <div className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
        <select aria-label="กรองระดับชั้น" value={grade} onChange={event => setGrade(event.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm">
          <option value="">ทุกระดับชั้น</option>{grades.map(item => <option key={item}>{item}</option>)}
        </select>
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} /><Input placeholder="ค้นหารหัสหรือชื่อวิชา" value={search} onChange={event => setSearch(event.target.value)} className="bg-white pl-10" /></div>
      </div>
      {loading ? <p className="py-8 text-center text-sm text-slate-500">กำลังโหลดหลักสูตร...</p> : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[680px] text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase text-slate-700"><tr><th className="px-4 py-3">รหัสวิชา</th><th className="px-4 py-3">ชื่อวิชา</th><th className="px-4 py-3">ระดับชั้น</th><th className="px-4 py-3">ประเภท</th><th className="px-4 py-3 text-center">หน่วยกิต</th><th className="px-4 py-3 text-right">จัดการ</th></tr></thead>
            <tbody>
              {list.map(subject => <tr key={subject.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-semibold text-slate-900">{subject.code}</td><td className="px-4 py-3">{subject.name}</td><td className="px-4 py-3">{subject.grade}</td><td className="px-4 py-3">{subject.type}</td><td className="px-4 py-3 text-center">{subject.credit.toFixed(1)}</td>
                <td className="px-4 py-3 text-right">{permission.canUpdate && <Button variant="ghost" size="sm" onClick={() => void editSubject(subject)}>แก้ไข</Button>}{permission.canDelete && <Button variant="ghost" size="icon" aria-label={`ลบ ${subject.name}`} className="text-rose-600" onClick={() => void deleteSubject(subject)}><Trash2 size={16} /></Button>}</td>
              </tr>)}
              {list.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-slate-500">ไม่พบรายวิชา</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ManageTaughtSubjects() {
  const { subjects, teachers, taughtSubjects, setTaughtSubjects, term } = useCurriculum();
  const { permission } = useWriteAccess();
  const [selectedTerm, setSelectedTerm] = useState(term);
  const list = taughtSubjects.filter(item => item.term === selectedTerm);

  const addTaughtSubject = async () => {
    if (!subjects.length || !teachers.length) {
      Swal.fire('ข้อมูลไม่ครบ', 'ต้องมีรายวิชาและบัญชีครูในระบบก่อนเปิดสอน', 'warning');
      return;
    }
    const result = await Swal.fire({
      title: 'เปิดรายวิชาที่สอน',
      html: `<select id="taught-subject" class="swal2-select w-[90%]">${subjects.map(subject => `<option value="${subject.id}">${subject.code} - ${subject.name}</option>`).join('')}</select><select id="taught-teacher" class="swal2-select w-[90%]">${teachers.map(teacher => `<option value="${teacher.id}">${teacher.name}</option>`).join('')}</select><input id="taught-term" class="swal2-input" value="${selectedTerm}" placeholder="ภาคเรียน/ปีการศึกษา">`,
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      preConfirm: () => {
        const termLabel = (document.getElementById('taught-term') as HTMLInputElement).value.trim();
        if (!termLabel) { Swal.showValidationMessage('กรุณาระบุภาคเรียน'); return false; }
        return {
          subject_id: (document.getElementById('taught-subject') as HTMLSelectElement).value,
          teacher_id: (document.getElementById('taught-teacher') as HTMLSelectElement).value,
          term_label: termLabel,
        };
      },
    });
    if (!result.isConfirmed || !result.value || !supabase) return;
    const { data, error } = await supabase.from('taught_subjects').insert(result.value).select('*').single();
    if (error) { Swal.fire('เปิดรายวิชาไม่สำเร็จ', error.message, 'error'); return; }
    setSelectedTerm(data.term_label);
    setTaughtSubjects(current => [...current, { id: data.id, subjectId: data.subject_id, term: data.term_label, teacherId: data.teacher_id }]);
  };

  const removeTaughtSubject = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('taught_subjects').delete().eq('id', id);
    if (error) { Swal.fire('ลบรายการไม่สำเร็จ', error.message, 'error'); return; }
    setTaughtSubjects(current => current.filter(item => item.id !== id));
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h3 className="text-lg font-bold text-slate-700">รายวิชาที่เปิดสอน</h3>
        {permission.canCreate && <Button type="button" onClick={() => void addTaughtSubject()}><Plus size={18} className="mr-2" />เปิดรายวิชา</Button>}
      </div>
      <label className="block max-w-xs text-sm font-semibold">ภาคเรียน/ปีการศึกษา<Input value={selectedTerm} onChange={event => setSelectedTerm(event.target.value)} className="mt-1" /></label>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[600px] text-left text-sm text-slate-600">
          <thead className="bg-slate-50 text-xs text-slate-700"><tr><th className="px-4 py-3">รหัสวิชา</th><th className="px-4 py-3">ชื่อวิชา</th><th className="px-4 py-3">ประเภท</th><th className="px-4 py-3">ผู้สอน</th><th className="px-4 py-3 text-right">จัดการ</th></tr></thead>
          <tbody>
            {list.map(item => {
              const subject = subjects.find(row => row.id === item.subjectId);
              const teacher = teachers.find(row => row.id === item.teacherId);
              return <tr key={item.id} className="border-t border-slate-100"><td className="px-4 py-3">{subject?.code || '-'}</td><td className="px-4 py-3">{subject?.name || 'รายวิชาที่ถูกลบ'}</td><td className="px-4 py-3">{subject?.category === 'religion' ? 'ศาสนา' : 'สามัญ'}</td><td className="px-4 py-3">{teacher?.name || 'ไม่พบผู้สอน'}</td><td className="px-4 py-3 text-right">{permission.canDelete && <Button type="button" variant="ghost" size="icon" aria-label={`ลบการเปิดสอน ${subject?.name || ''}`} className="text-rose-600" onClick={() => void removeTaughtSubject(item.id)}><Trash2 size={16} /></Button>}</td></tr>;
            })}
            {!list.length && <tr><td colSpan={5} className="p-8 text-center text-slate-500">ไม่มีรายการเปิดสอนในภาคเรียนนี้</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ManageLearningPlans() {
  const { subjects, classes, learningPlans, setLearningPlans, term } = useCurriculum();
  const { permission } = useWriteAccess();
  const [room, setRoom] = useState('');
  const [selectedTerm, setSelectedTerm] = useState(term);
  const plans = learningPlans.filter(plan => plan.className === room && plan.term === selectedTerm);
  const planSubjects = plans.map(plan => ({ plan, subject: subjects.find(subject => subject.id === plan.subjectId) })).filter(item => item.subject);

  useEffect(() => {
    if (!classes.includes(room)) setRoom(classes[0] || '');
  }, [classes, room]);

  const addSubject = async () => {
    if (!room || !subjects.length) {
      Swal.fire('ข้อมูลไม่ครบ', 'ต้องเลือกห้องเรียนและมีรายวิชาในระบบก่อน', 'warning');
      return;
    }
    const available = subjects.filter(subject => !plans.some(plan => plan.subjectId === subject.id));
    if (!available.length) { Swal.fire('ข้อมูลครบแล้ว', 'รายวิชาทั้งหมดถูกเพิ่มในแผนนี้แล้ว', 'info'); return; }
    const result = await Swal.fire({
      title: `เพิ่มวิชาในแผน ${room}`,
      html: `<select id="plan-subject" class="swal2-select w-[90%]">${available.map(subject => `<option value="${subject.id}">${subject.code} - ${subject.name} (${subject.category === 'general' ? 'สามัญ' : 'ศาสนา'})</option>`).join('')}</select><input id="plan-term" class="swal2-input" value="${selectedTerm}" placeholder="ภาคเรียน/ปีการศึกษา">`,
      showCancelButton: true,
      confirmButtonText: 'เพิ่มเข้าแผน',
      preConfirm: () => {
        const termLabel = (document.getElementById('plan-term') as HTMLInputElement).value.trim();
        if (!termLabel) { Swal.showValidationMessage('กรุณาระบุภาคเรียน'); return false; }
        return { subject_id: (document.getElementById('plan-subject') as HTMLSelectElement).value, term_label: termLabel };
      },
    });
    if (!result.isConfirmed || !result.value || !supabase) return;
    const { data, error } = await supabase.from('class_learning_plans').insert({ ...result.value, class_name: room }).select('*').single();
    if (error) { Swal.fire('เพิ่มแผนไม่สำเร็จ', error.message, 'error'); return; }
    setSelectedTerm(data.term_label);
    setLearningPlans(current => [...current, { id: data.id, className: data.class_name, subjectId: data.subject_id, term: data.term_label }]);
  };

  const removeSubject = async (plan: LearningPlan) => {
    if (!supabase) return;
    const { error } = await supabase.from('class_learning_plans').delete().eq('id', plan.id);
    if (error) { Swal.fire('นำวิชาออกไม่สำเร็จ', error.message, 'error'); return; }
    setLearningPlans(current => current.filter(item => item.id !== plan.id));
  };

  const totalCredits = planSubjects.reduce((sum, item) => sum + (item.subject?.credit || 0), 0);

  return (
    <section className="space-y-5">
      <h3 className="text-lg font-bold text-slate-700">แผนการเรียนประจำห้อง</h3>
      <div className="grid gap-5 md:grid-cols-[minmax(220px,1fr)_2fr]">
        <aside className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label className="block text-sm font-semibold">ห้องเรียน<select value={room} onChange={event => setRoom(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3">{classes.map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="block text-sm font-semibold">ภาคเรียน/ปีการศึกษา<Input value={selectedTerm} onChange={event => setSelectedTerm(event.target.value)} className="mt-1" /></label>
          <p className="rounded-lg bg-white p-3 text-sm text-slate-600">วิชาในแผน {planSubjects.length} วิชา · รวม {totalCredits.toFixed(1)} หน่วยกิต</p>
        </aside>
        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between gap-2"><h4 className="font-bold text-slate-700">รายวิชาในแผน</h4>{permission.canCreate && <Button type="button" variant="outline" size="sm" onClick={() => void addSubject()}><Plus size={14} className="mr-1" />เพิ่มวิชา</Button>}</div>
          {planSubjects.map(({ plan, subject }) => <div key={plan.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3"><div><span className="mr-2 text-sm font-bold text-slate-800">{subject?.code}</span><span className="text-sm text-slate-600">{subject?.name}</span><span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">{subject?.category === 'general' ? 'สามัญ' : 'ศาสนา'} · {subject?.credit.toFixed(1)} นก.</span></div>{permission.canDelete && <Button type="button" variant="ghost" size="icon" aria-label={`นำ ${subject?.name} ออกจากแผน`} className="text-rose-600" onClick={() => void removeSubject(plan)}><Trash2 size={15} /></Button>}</div>)}
          {!planSubjects.length && <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">ยังไม่มีวิชาในแผนนี้</p>}
        </div>
      </div>
    </section>
  );
}

function ManageRegistration() {
  const { classes, students, learningPlans, subjects, registrations, setRegistrations, term, reload } = useCurriculum();
  const { permission } = useWriteAccess();
  const roomPairs = useMemo(() => {
    const pairs = new Set<string>();
    students.filter(student => student.role === 'student').forEach(student => {
      if (student.class) pairs.add(`general:${student.class}`);
      if (student.religionClass) pairs.add(`religion:${student.religionClass}`);
    });
    classes.forEach(room => {
      if (students.some(student => student.role === 'student' && student.class === room)) pairs.add(`general:${room}`);
      if (students.some(student => student.role === 'student' && student.religionClass === room)) pairs.add(`religion:${room}`);
    });
    return [...pairs].map(value => {
      const [type, room] = value.split(':') as ['general' | 'religion', string];
      return { type, room };
    }).sort((a, b) => a.room.localeCompare(b.room) || a.type.localeCompare(b.type));
  }, [classes, students]);

  const register = async (onlyPair?: { room: string; type: 'general' | 'religion' }) => {
    if (!permission.canCreate) return;
    if (!supabase) { Swal.fire('ลงทะเบียนไม่สำเร็จ', 'ยังไม่ได้เชื่อมต่อ Supabase', 'error'); return; }
    const pairs = onlyPair ? [onlyPair] : roomPairs;
    const rows: Array<{ student_id: string; subject_id: string; class_name: string; enrollment_type: 'general' | 'religion'; term_label: string }> = [];
    for (const pair of pairs) {
      const roomStudents = students.filter(student => student.role === 'student' && (pair.type === 'general' ? student.class : student.religionClass) === pair.room);
      const subjectIds = learningPlans.filter(plan => plan.className === pair.room && plan.term === term)
        .map(plan => plan.subjectId)
        .filter(id => subjects.some(subject => subject.id === id && subject.category === pair.type));
      if (!roomStudents.length || !subjectIds.length) continue;
      roomStudents.forEach(student => subjectIds.forEach(subjectId => rows.push({
        student_id: student.id,
        subject_id: subjectId,
        class_name: pair.room,
        enrollment_type: pair.type,
        term_label: term,
      })));
    }
    if (!rows.length) {
      Swal.fire('ไม่มีรายการให้ลงทะเบียน', 'ตรวจสอบห้องนักเรียนและแผนการเรียนตามประเภทห้อง/ภาคเรียน', 'warning');
      return;
    }
    const confirm = await Swal.fire({
      title: onlyPair ? `ลงทะเบียนห้อง ${onlyPair.room} (${onlyPair.type === 'general' ? 'สามัญ' : 'ศาสนา'})?` : 'ลงทะเบียนนักเรียนทั้งหมด?',
      text: `จะเพิ่มรายการเรียน ${rows.length} รายการในภาคเรียน ${term}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'ดำเนินการ',
      cancelButtonText: 'ยกเลิก',
    });
    if (!confirm.isConfirmed) return;
    for (let index = 0; index < rows.length; index += 500) {
      const { error } = await supabase.from('student_course_registrations').upsert(rows.slice(index, index + 500), {
        onConflict: 'student_id,subject_id,term_label',
        ignoreDuplicates: true,
      });
      if (error) { Swal.fire('ลงทะเบียนไม่สำเร็จ', error.message, 'error'); return; }
    }
    await reload();
    Swal.fire({ title: 'ลงทะเบียนสำเร็จ', text: `บันทึกแล้ว ${rows.length} รายการ`, icon: 'success' });
  };

  const getStats = (pair: { room: string; type: 'general' | 'religion' }) => {
    const studentIds = students.filter(student => student.role === 'student' && (pair.type === 'general' ? student.class : student.religionClass) === pair.room).map(student => student.id);
    const subjectIds = learningPlans.filter(plan => plan.className === pair.room && plan.term === term)
      .map(plan => plan.subjectId)
      .filter(id => subjects.some(subject => subject.id === id && subject.category === pair.type));
    const registered = registrations.filter(item => item.className === pair.room && item.type === pair.type && item.term === term).length;
    return { studentCount: studentIds.length, subjectCount: subjectIds.length, registered };
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div><h3 className="text-lg font-bold text-slate-700">ลงทะเบียนเรียนตามห้องจริง</h3><p className="text-sm text-slate-500">ระบบใช้ห้องสามัญและห้องศาสนาของนักเรียนแยกกัน</p></div>
        {permission.canCreate && <Button type="button" onClick={() => void register()}><ClipboardCheck size={17} className="mr-2" />ลงทะเบียนทั้งหมด</Button>}
      </div>
      <label className="block max-w-xs text-sm font-semibold">ภาคเรียน/ปีการศึกษา<Input value={term} readOnly className="mt-1 bg-slate-50" /></label>
      <div className="grid gap-4 md:grid-cols-2">
        {roomPairs.map(pair => {
          const stats = getStats(pair);
          const isComplete = stats.subjectCount > 0 && stats.registered >= stats.studentCount * stats.subjectCount;
          return <article key={`${pair.type}:${pair.room}`} className={`rounded-2xl border p-5 shadow-sm ${isComplete ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-200 bg-white'}`}>
            <div className="mb-4 flex items-start justify-between gap-2">
              <div><h4 className="text-lg font-bold text-slate-800">{pair.room}</h4><span className="text-xs font-semibold text-slate-500">{pair.type === 'general' ? 'ห้องสามัญ' : 'ห้องศาสนา'}</span></div>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${isComplete ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{isComplete ? 'ลงทะเบียนครบแล้ว' : 'รอประมวลผล'}</span>
            </div>
            <p className="text-sm text-slate-600">นักเรียน {stats.studentCount} คน · วิชา {stats.subjectCount} วิชา · ลงทะเบียนแล้ว {stats.registered} รายการ</p>
            {permission.canCreate && <Button type="button" disabled={!stats.studentCount || !stats.subjectCount} onClick={() => void register(pair)} className="mt-4 w-full">ลงทะเบียนห้องนี้</Button>}
          </article>;
        })}
        {!roomPairs.length && <p className="col-span-full rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">ยังไม่มีนักเรียนที่กำหนดห้องสามัญหรือห้องศาสนา</p>}
      </div>
      <p className="flex items-center gap-2 text-xs text-slate-500"><CheckCircle2 size={14} />รายการลงทะเบียนจะไม่ซ้ำเมื่อกดประมวลผลซ้ำในภาคเรียนเดิม</p>
    </section>
  );
}

function ManageTranscripts() {
  const { students, registrations, term } = useCurriculum();
  const [studentId, setStudentId] = useState('');
  const student = students.find(item => item.id === studentId);
  const transcriptRows = registrations.filter(item => item.studentId === studentId && item.term === term);
  const selectedIds = new Set(transcriptRows.map(item => item.subjectId));

  return (
    <section className="space-y-5">
      <h3 className="text-lg font-bold text-slate-700">สรุปรายวิชาที่ลงทะเบียนเพื่อประกอบเอกสาร ปพ.</h3>
      <label className="block max-w-lg text-sm font-semibold">เลือกนักเรียน<select value={studentId} onChange={event => setStudentId(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3"><option value="">เลือกนักเรียน</option>{students.filter(item => item.role === 'student').map(item => <option key={item.id} value={item.id}>{item.name} · {item.studentId || item.id}</option>)}</select></label>
      {student && <div className="rounded-xl border border-slate-200 p-4"><p className="font-bold">{student.name} · สามัญ {student.class || '-'} · ศาสนา {student.religionClass || '-'}</p><p className="mt-1 text-sm text-slate-500">ลงทะเบียน {transcriptRows.length} วิชาในภาคเรียน {term}</p><div className="mt-3 flex flex-wrap gap-2">{transcriptRows.map(row => <span key={row.id} className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">{row.className} · {row.type === 'general' ? 'สามัญ' : 'ศาสนา'}</span>)}</div><p className="mt-3 text-xs text-slate-500">ผลการเรียน/คะแนนต้องบันทึกในระบบผลการเรียนก่อนออกเอกสารฉบับทางการ</p></div>}
    </section>
  );
}
