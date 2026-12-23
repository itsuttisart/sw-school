import React, { useEffect, useState } from 'react';
import { User } from '@/lib/types';
import { CalendarDays, BookOpen, Clock, Users, ArrowLeft, CheckCircle, XCircle, AlertCircle, Save } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import Swal from 'sweetalert2';
import { useSchoolData } from '@/lib/useSchoolData';
import { recordAttendance, useAttendanceSnapshot } from '@/lib/attendanceStore';
import { loadAdminSettings, loadSchedules } from '@/lib/schoolStore';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

const DEFAULT_DAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'];

export function TeacherSchedule({ user }: { user: User }) {
  const { users } = useSchoolData();
  const attendance = useAttendanceSnapshot();
  const [activeView, setActiveView] = useState<'schedule' | 'attendance'>('schedule');
  const [selectedClass, setSelectedClass] = useState<{ day: string; period: number; className: string; subject: string } | null>(null);
  const [schedules, setSchedules] = useState<Array<{ id: string; day: string; period: number; className: string; subject: string; teacher: string; teacherId?: string }>>([]);
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [periods, setPeriods] = useState<Array<{ id: number; time: string }>>([]);
  useEffect(() => {
    const loadSchedule = async () => {
      const [entries, settings] = await Promise.all([
        loadSchedules(),
        loadAdminSettings<{ workingDays: string[] }>({ workingDays: DEFAULT_DAYS }),
      ]);
      setSchedules(entries);
      setDays(Array.isArray(settings.workingDays) && settings.workingDays.length ? settings.workingDays : DEFAULT_DAYS);
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.from('school_periods').select('period_number,starts_at,ends_at').eq('active', true).order('period_number');
        if (error) throw error;
        setPeriods((data || []).map(period => ({
          id: period.period_number,
          time: `${period.starts_at.slice(0, 5)}-${period.ends_at.slice(0, 5)}`,
        })));
      }
    };
    void loadSchedule().catch(error => Swal.fire('โหลดตารางสอนไม่สำเร็จ', error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ', 'error'));
  }, []);
  const today = new Date().toISOString().slice(0, 10);
  const subjectId = selectedClass ? `${selectedClass.subject}:${selectedClass.className}` : '';
  const roster = users.filter(student => student.role === 'student' && student.studentId
    && (student.class === selectedClass?.className || student.religionClass === selectedClass?.className));
  const students = roster.map((student, index) => ({
    id: student.id,
    name: student.name,
    number: student.studentNumber || String(index + 1),
    status: attendance.find(record => record.studentId === student.id && record.date === today && record.source === 'subject' && record.subjectId === subjectId)?.status || 'pending'
  }));

  const handleClassClick = (slot: { day: string; period: number; className: string; subject: string }) => {
    const periodTime = periods.find(item => item.id === slot.period)?.time || '';
    Swal.fire({
      title: `${slot.subject}`,
      text: `ห้อง ${slot.className} | ${slot.day} · คาบ ${slot.period}${periodTime ? ` (${periodTime})` : ''}`,
      icon: 'info',
      showCancelButton: true,
      confirmButtonText: 'เช็คชื่อเข้าเรียน',
      cancelButtonText: 'ปิด',
      confirmButtonColor: '#10b981'
    }).then((result) => {
      if (result.isConfirmed) {
        setSelectedClass(slot);
        setActiveView('attendance');
      }
    });
  };

  const handleStatusChange = (id: string, newStatus: string) => {
    recordAttendance([{ studentId: id, date: today, status: newStatus as 'present' | 'absent' | 'leave', source: 'subject', subjectId }]);
  };

  const saveAttendance = () => {
    Swal.fire({
      title: 'บันทึกสำเร็จ',
      text: 'บันทึกการเข้าเรียนรายวิชาเรียบร้อยแล้ว',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false
    });
    setActiveView('schedule');
  };

  if (activeView === 'attendance' && selectedClass) {
    return (
      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 min-h-[70vh]">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 pb-6 border-b border-slate-100">
          <div>
            <button onClick={() => setActiveView('schedule')} className="flex items-center text-sm font-bold text-slate-500 hover:text-blue-600 mb-2 transition-colors">
              <ArrowLeft size={16} className="mr-1" /> กลับไปตารางสอน
            </button>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
              <Users className="text-emerald-500" /> เช็คชื่อ: {selectedClass.subject}
            </h2>
            <p className="text-slate-500 text-sm mt-1">ห้อง {selectedClass.className} | {selectedClass.day} · คาบ {selectedClass.period} ({periods.find(period => period.id === selectedClass.period)?.time || '-'})</p>
          </div>
          <Button onClick={saveAttendance} className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md">
            <Save size={18} className="mr-2" /> บันทึกข้อมูล
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex justify-between items-center">
            <span className="font-bold text-slate-600">ทั้งหมด</span>
            <span className="text-xl font-bold text-slate-800">{students.length}</span>
          </div>
          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex justify-between items-center">
            <span className="font-bold text-emerald-700">มา</span>
            <span className="text-xl font-bold text-emerald-600">{students.filter(s => s.status === 'present').length}</span>
          </div>
          <div className="p-4 bg-rose-50 rounded-2xl border border-rose-100 flex justify-between items-center">
            <span className="font-bold text-rose-700">ขาด</span>
            <span className="text-xl font-bold text-rose-600">{students.filter(s => s.status === 'absent').length}</span>
          </div>
          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex justify-between items-center">
            <span className="font-bold text-amber-700">ลา</span>
            <span className="text-xl font-bold text-amber-600">{students.filter(s => s.status === 'leave').length}</span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left text-slate-600">
            <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 font-bold w-20 text-center">เลขที่</th>
                <th className="px-6 py-4 font-bold">ชื่อ-นามสกุล</th>
                <th className="px-6 py-4 font-bold text-center">สถานะปัจจุบัน</th>
                <th className="px-6 py-4 font-bold text-center">อัปเดต</th>
              </tr>
            </thead>
            <tbody>
              {students.map(student => (
                <tr key={student.id} className="bg-white border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-6 py-4 font-bold text-slate-400 text-center">{student.number}</td>
                  <td className="px-6 py-4 font-medium text-slate-900">{student.name}</td>
                  <td className="px-6 py-4 text-center">
                    {student.status === 'present' && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">มาเรียน</span>}
                    {student.status === 'absent' && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700">ขาดเรียน</span>}
                    {student.status === 'leave' && <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-700">ลา</span>}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-center gap-2">
                      <button onClick={() => handleStatusChange(student.id, 'present')} className={`p-2 rounded-lg transition-colors ${student.status === 'present' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}><CheckCircle size={18}/></button>
                      <button onClick={() => handleStatusChange(student.id, 'absent')} className={`p-2 rounded-lg transition-colors ${student.status === 'absent' ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}><XCircle size={18}/></button>
                      <button onClick={() => handleStatusChange(student.id, 'leave')} className={`p-2 rounded-lg transition-colors ${student.status === 'leave' ? 'bg-amber-100 text-amber-600' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}><AlertCircle size={18}/></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <CalendarDays className="text-blue-500" /> ตารางสอน
          </h2>
          <p className="text-slate-500 text-sm mt-1">ภาคเรียนที่ 1/2569 | คลิกที่รายวิชาเพื่อเช็คชื่อนักเรียน</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-200 border-collapse">
          <thead>
            <tr>
              <th className="p-3 border border-slate-200 bg-slate-50 font-bold text-slate-600 text-center w-24">วัน / เวลา</th>
              {periods.map(period => <th key={period.id} className="p-3 border border-slate-200 bg-slate-50 font-bold text-slate-600 text-center">{period.time}</th>)}
            </tr>
          </thead>
          <tbody>
            {days.map(day => (
              <tr key={day}>
                <td className="p-3 border border-slate-200 bg-slate-50 font-bold text-slate-700 text-center">{day}</td>
                {periods.map(({ id: period }) => {
                  const slot = schedules.find(item => item.day === day && item.period === period && (
                    item.teacherId === user.id
                    || (!item.teacherId && item.teacher === user.name)
                    || Boolean(user.advisoryClass && item.className === user.advisoryClass)
                  ));
                  return <td key={period} className="p-2 border border-slate-200 text-center h-24 align-top">
                    {slot ? (
                      <div
                        onClick={() => handleClassClick(slot)}
                        className="bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl p-3 h-full cursor-pointer transition-colors flex flex-col justify-center items-center group"
                      >
                        <span className="font-bold text-blue-800 text-sm">{slot.subject}</span>
                        <span className="text-xs text-blue-600 mt-1">{slot.className}</span>
                        <span className="text-[10px] text-blue-400 mt-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center"><CheckCircle size={10} className="mr-1"/> แตะเพื่อเช็คชื่อ</span>
                      </div>
                    ) : (
                      <div className="bg-slate-50 rounded-xl p-3 h-full flex items-center justify-center text-slate-400 text-sm">
                        ว่าง
                      </div>
                    )}
                  </td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
