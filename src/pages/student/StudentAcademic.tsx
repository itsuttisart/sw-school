import React, { useEffect, useState } from 'react';
import { User } from '@/lib/types';
import { Calendar, BookOpen, Clock, FileEdit, CheckCircle, XCircle, AlertCircle, CalendarDays, Upload, FileText, CheckSquare } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import Swal from 'sweetalert2';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { useAttendanceSnapshot } from '@/lib/attendanceStore';
import { loadAdminSettings, loadSchedules } from '@/lib/schoolStore';

// ---------------------------------------------------------
// 1. ตารางเรียน (Student Schedule)
// ---------------------------------------------------------
export function StudentSchedule({ user }: { user: User }) {
  const studentClasses = [user.class, user.religionClass].filter((value): value is string => Boolean(value));
  const [schedules, setSchedules] = useState<Array<{ id: string; day: string; period: number; className: string; subject: string; teacher: string }>>([]);
  const [days, setDays] = useState(['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์']);
  const [periods, setPeriods] = useState<Array<{ id: number; time: string }>>([]);
  const [selectedRoom, setSelectedRoom] = useState(user.class || user.religionClass || '');
  useEffect(() => {
    const loadSchedule = async () => {
      const [entries, settings] = await Promise.all([
        loadSchedules(),
        loadAdminSettings<{ workingDays: string[] }>({ workingDays: ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'] }),
      ]);
      setSchedules(entries);
      setDays(Array.isArray(settings.workingDays) && settings.workingDays.length ? settings.workingDays : ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์']);
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.from('school_periods').select('period_number,starts_at,ends_at').eq('active', true).order('period_number');
        if (error) throw error;
        setPeriods((data || []).map(period => ({ id: period.period_number, time: `${period.starts_at.slice(0, 5)}-${period.ends_at.slice(0, 5)}` })));
      }
    };
    void loadSchedule().catch(error => Swal.fire('โหลดตารางเรียนไม่สำเร็จ', error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการเชื่อมต่อ', 'error'));
  }, []);
  const studentSchedule = days.map(day => ({
    day,
    slots: periods.map(period => {
      const item = schedules.find(entry => entry.day === day && entry.period === period.id && entry.className === selectedRoom);
      return item ? { time: period.time, subject: item.subject, teacher: item.teacher, room: item.className } : { time: period.time, subject: '', teacher: '', room: '' };
    }),
  }));
  return (
    <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <BookOpen className="text-blue-500" /> ตารางเรียน
          </h2>
          <p className="text-slate-500 text-sm mt-1">ห้องสามัญ {user.class || '-'} · ห้องศาสนา {user.religionClass || '-'}</p>
        </div>
        {studentClasses.length > 1 && <label className="text-sm font-semibold text-slate-700">แสดงตาราง
          <select value={selectedRoom} onChange={event => setSelectedRoom(event.target.value)} className="mt-1 block h-10 rounded-lg border border-slate-200 bg-white px-3">
            <option value={user.class}>{`ห้องสามัญ · ${user.class}`}</option>
            <option value={user.religionClass}>{`ห้องศาสนา · ${user.religionClass}`}</option>
          </select>
        </label>}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] border-collapse">
          <thead>
            <tr>
              <th className="p-3 border border-slate-200 bg-slate-50 font-bold text-slate-600 text-center w-24">วัน / เวลา</th>
              {periods.map(period => <th key={period.id} className="p-3 border border-slate-200 bg-slate-50 font-bold text-slate-600 text-center">{period.time}</th>)}
            </tr>
          </thead>
          <tbody>
            {studentSchedule.map(dayData => (
              <tr key={dayData.day}>
                <td className="p-3 border border-slate-200 bg-slate-50 font-bold text-slate-700 text-center">{dayData.day}</td>
                {dayData.slots.map((slot, index) => (
                  <td key={periods[index]?.id} className="p-2 border border-slate-200 text-center h-24 align-top">
                    {!slot.subject ? (
                      <div className="bg-amber-50 rounded-xl p-3 h-full flex flex-col items-center justify-center text-amber-700">
                        <span className="font-bold text-sm">{slot.subject}</span>
                      </div>
                    ) : (
                      <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 h-full flex flex-col justify-center items-center">
                        <span className="font-bold text-blue-800 text-sm">{slot.subject}</span>
                        <span className="text-xs text-blue-600 mt-1">{slot.teacher}</span>
                        <span className="text-[10px] text-blue-400 mt-1">{slot.room}</span>
                      </div>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// 2. การบ้าน (Student Homework)
// ---------------------------------------------------------
export function StudentHomework({ user }: { user: User }) {
  const [homework, setHomework] = useState<Array<{ id: string; subject: string; title: string; dueDate: string; status: 'pending' | 'submitted'; teacher: string }>>([]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    Promise.all([
      supabase.from('homework_assignments').select('*, profiles:teacher_id(name)').eq('class_name', user.class || ''),
      supabase.from('homework_submissions').select('assignment_id').eq('student_id', user.id)
    ]).then(([assignmentResult, submissionResult]) => {
      if (assignmentResult.error) return;
      const submittedIds = new Set((submissionResult.data || []).map(row => row.assignment_id));
      setHomework((assignmentResult.data || []).map(row => {
        const profile = row.profiles as unknown as { name?: string } | null;
        return { id: row.id, subject: row.subject_name, title: row.title, dueDate: row.due_at ? String(row.due_at).slice(0, 10) : '-', status: submittedIds.has(row.id) ? 'submitted' : 'pending', teacher: profile?.name || '-' };
      }));
    });
  }, [user.id, user.class]);

  const handleSubmit = (id: string) => {
    Swal.fire({
      title: 'ส่งการบ้าน',
      text: 'คุณต้องการแนบไฟล์ส่งการบ้านใช่หรือไม่?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'เลือกไฟล์และส่ง',
      cancelButtonText: 'ยกเลิก'
    }).then((result) => {
      if (result.isConfirmed && isSupabaseConfigured && supabase) {
        supabase.from('homework_submissions').upsert({ assignment_id: id, student_id: user.id, message: 'ส่งงานผ่านระบบ' }, { onConflict: 'assignment_id,student_id' }).then(({ error }) => {
          if (error) { Swal.fire('ส่งงานไม่สำเร็จ', error.message, 'error'); return; }
          setHomework(current => current.map(item => item.id === id ? { ...item, status: 'submitted' } : item));
          Swal.fire('สำเร็จ!', 'ส่งการบ้านเรียบร้อยแล้ว', 'success');
        });
      }
    });
  };

  return (
    <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FileEdit className="text-blue-500" /> การบ้าน / ภาระงาน
          </h2>
          <p className="text-slate-500 text-sm mt-1">รายการภาระงานที่ต้องส่ง</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {homework.map(hw => (
          <div key={hw.id} className="border border-slate-200 rounded-2xl p-5 hover:shadow-md transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex justify-between items-start mb-3">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">{hw.subject}</span>
                {hw.status === 'submitted' ? (
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 flex items-center gap-1"><CheckCircle size={12}/> ส่งแล้ว</span>
                ) : (
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 flex items-center gap-1"><AlertCircle size={12}/> ยังไม่ส่ง</span>
                )}
              </div>
              <h3 className="font-bold text-lg text-slate-800 mb-2">{hw.title}</h3>
              <p className="text-sm text-slate-500 mb-1">กำหนดส่ง: <span className="font-medium text-rose-500">{hw.dueDate}</span></p>
              <p className="text-xs text-slate-400">ผู้สั่ง: {hw.teacher}</p>
            </div>
            
            <div className="mt-6 pt-4 border-t border-slate-100">
              {hw.status === 'pending' ? (
                <Button onClick={() => handleSubmit(hw.id)} className="w-full bg-blue-600 hover:bg-blue-700 text-white shadow-sm">
                  <Upload size={16} className="mr-2" /> ส่งงาน
                </Button>
              ) : (
                <Button variant="outline" className="w-full text-emerald-600 border-emerald-200 hover:bg-emerald-50">
                  <CheckSquare size={16} className="mr-2" /> ดูงานที่ส่งแล้ว
                </Button>
              )}
            </div>
          </div>
        ))}
        {homework.length === 0 && <p className="col-span-full rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">ยังไม่มีรายการการบ้านสำหรับห้องนี้</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------
// 3. การเข้าเรียน (Student Attendance)
// ---------------------------------------------------------
export function StudentAttendance({ user }: { user: User }) {
  const records = useAttendanceSnapshot().filter(record => record.studentId === user.id);
  const dailyRecords = records.filter(record => record.source === 'daily');
  const presentCount = dailyRecords.filter(record => record.status === 'present').length;
  const absentCount = dailyRecords.filter(record => record.status === 'absent').length;
  const leaveCount = dailyRecords.filter(record => record.status === 'leave').length;
  const attendedCount = presentCount + dailyRecords.filter(record => record.status === 'late').length;
  const attendanceRate = dailyRecords.length ? Math.round(attendedCount / dailyRecords.length * 100) : null;
  const subjectMap = new Map<string, { subject: string; present: number; absent: number; leave: number; late: number; total: number }>();
  records.filter(record => record.source === 'subject').forEach(record => {
    const subject = record.subjectId?.split(':')[0] || 'ไม่ระบุรายวิชา';
    const summary = subjectMap.get(subject) || { subject, present: 0, absent: 0, leave: 0, late: 0, total: 0 };
    summary[record.status === 'pending' ? 'absent' : record.status] += 1;
    summary.total += 1;
    subjectMap.set(subject, summary);
  });
  const subjectSummary = [...subjectMap.values()];
  const attendanceLog = records.slice().sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Clock className="text-emerald-500" /> สถิติการเข้าเรียน
          </h2>
          <p className="text-slate-500 text-sm mt-1">ประวัติการเข้าแถวโฮมรูมและรายวิชา</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
         <div className="p-4 border border-emerald-100 rounded-2xl bg-emerald-50 flex flex-col justify-between shadow-sm">
            <span className="font-bold text-emerald-700 text-sm mb-1">มาเรียน (โฮมรูม)</span>
            <h3 className="text-2xl md:text-3xl font-bold text-emerald-600">{presentCount}</h3>
         </div>
         <div className="p-4 border border-rose-100 rounded-2xl bg-rose-50 flex flex-col justify-between shadow-sm">
            <span className="font-bold text-rose-700 text-sm mb-1">ขาดเรียน</span>
            <h3 className="text-2xl md:text-3xl font-bold text-rose-600">{absentCount}</h3>
         </div>
         <div className="p-4 border border-amber-100 rounded-2xl bg-amber-50 flex flex-col justify-between shadow-sm">
            <span className="font-bold text-amber-700 text-sm mb-1">ลากิจ/ป่วย</span>
            <h3 className="text-2xl md:text-3xl font-bold text-amber-600">{leaveCount}</h3>
         </div>
         <div className="p-4 border border-blue-100 rounded-2xl bg-blue-50 flex flex-col justify-between shadow-sm">
            <span className="font-bold text-blue-700 text-sm mb-1">เปอร์เซ็นต์มาเรียน</span>
            <h3 className="text-2xl md:text-3xl font-bold text-blue-600">{attendanceRate === null ? '-' : `${attendanceRate}%`}</h3>
         </div>
      </div>

      <h3 className="text-lg font-bold text-slate-800 mb-4 border-b border-slate-100 pb-2">สรุปการเข้าเรียนรายวิชา</h3>
      <div className="overflow-x-auto rounded-xl border border-slate-200 mb-8">
        <table className="w-full text-sm text-left text-slate-600 min-w-150">
          <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-bold">รายวิชา</th>
              <th className="px-6 py-4 font-bold text-center">มาเรียน</th>
              <th className="px-6 py-4 font-bold text-center">ขาด</th>
              <th className="px-6 py-4 font-bold text-center">ลา</th>
              <th className="px-6 py-4 font-bold text-center">สาย</th>
              <th className="px-6 py-4 font-bold text-center">คาบเรียนทั้งหมด</th>
            </tr>
          </thead>
          <tbody>
            {subjectSummary.map((sub) => (
              <tr key={sub.subject} className="bg-white border-b border-slate-100 hover:bg-slate-50">
                <td className="px-6 py-4 font-bold text-slate-800">{sub.subject}</td>
                <td className="px-6 py-4 text-center text-emerald-600 font-bold">{sub.present}</td>
                <td className="px-6 py-4 text-center text-rose-600 font-bold">{sub.absent}</td>
                <td className="px-6 py-4 text-center text-amber-600 font-bold">{sub.leave}</td>
                <td className="px-6 py-4 text-center text-orange-600 font-bold">{sub.late}</td>
                <td className="px-6 py-4 text-center text-slate-500 font-bold">{sub.total}</td>
              </tr>
            ))}
            {subjectSummary.length === 0 && <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-500">ยังไม่มีบันทึกการเข้าเรียนรายวิชา</td></tr>}
          </tbody>
        </table>
      </div>

      <h3 className="text-lg font-bold text-slate-800 mb-4 border-b border-slate-100 pb-2">ประวัติการบันทึก</h3>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm text-left text-slate-600">
          <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-bold">วันที่</th>
              <th className="px-6 py-4 font-bold">ประเภท / รายวิชา</th>
              <th className="px-6 py-4 font-bold">เวลาเข้า</th>
              <th className="px-6 py-4 font-bold">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {attendanceLog.map((log) => (
              <tr key={log.id} className="bg-white border-b border-slate-100 hover:bg-slate-50">
                <td className="px-6 py-4 font-medium text-slate-900">{log.date}</td>
                <td className="px-6 py-4">
                  {log.source === 'daily' ? (
                    <span className="font-bold text-blue-600">เข้าแถว / โฮมรูม</span>
                  ) : (
                    <span>เข้าเรียนวิชา: <span className="font-bold text-slate-700">{log.subjectId?.split(':')[0]}</span></span>
                  )}
                </td>
                <td className="px-6 py-4">{log.arrival || '-'}</td>
                <td className="px-6 py-4">
                  {log.status === 'present' || log.status === 'late' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700"><CheckCircle size={12}/> มา</span>
                  ) : log.status === 'leave' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-700"><AlertCircle size={12}/> ลา</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700"><XCircle size={12}/> ขาด</span>
                  )}
                </td>
              </tr>
            ))}
            {attendanceLog.length === 0 && <tr><td colSpan={4} className="px-6 py-8 text-center text-slate-500">ยังไม่มีประวัติการเข้าเรียน</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
