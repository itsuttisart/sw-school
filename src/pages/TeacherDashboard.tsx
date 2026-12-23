import React, { useEffect, useState } from 'react';
import { User } from '@/lib/types';
import { BookOpen, Calendar, Users, FileSignature, ClipboardCheck, MessageSquare } from 'lucide-react';
import { useSchoolData } from '@/lib/useSchoolData';
import { useAttendanceSnapshot } from '@/lib/attendanceStore';
import { loadSchedules } from '@/lib/schoolStore';

export function TeacherDashboard({ user }: { user: User }) {
  const { users } = useSchoolData();
  const attendance = useAttendanceSnapshot();
  const students = users.filter(candidate => candidate.role === 'student' && (!user.advisoryClass || candidate.class === user.advisoryClass));
  const today = new Date().toISOString().slice(0, 10);
  const records = attendance.filter(record => record.date === today && record.source === 'daily' && students.some(student => student.id === record.studentId));
  const completed = students.length ? Math.round(records.length / students.length * 100) : 0;
  const [schedules, setSchedules] = useState<Array<{ id: string; day: string; period: number; className: string; subject: string; teacher: string }>>([]);
  useEffect(() => { loadSchedules().then(setSchedules).catch(() => undefined); }, []);
  const todayName = new Intl.DateTimeFormat('th-TH', { weekday: 'long' }).format(new Date());
  const dayMap: Record<string, string> = { 'วันจันทร์': 'จันทร์', 'วันอังคาร': 'อังคาร', 'วันพุธ': 'พุธ', 'วันพฤหัสบดี': 'พฤหัสบดี', 'วันศุกร์': 'ศุกร์', 'วันเสาร์': 'เสาร์', 'วันอาทิตย์': 'อาทิตย์' };
  const todaysSchedule = schedules.filter(item => item.day === dayMap[todayName] && (item.teacher.includes(user.name) || item.className === user.advisoryClass));
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 h-full md:grid-rows-6">
      
      {/* Stat 1: Students */}
      <div className="relative md:col-span-4 md:row-span-2 overflow-hidden rounded-3xl border border-emerald-700 bg-gradient-to-br from-emerald-600 to-emerald-700 p-6 text-white shadow-sm flex flex-col justify-between">
        <Users aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-3 h-28 w-28 text-white/10" />
        <div className="relative z-10 flex justify-between items-start mb-4 md:mb-0">
          <div className="p-3 bg-white/20 rounded-2xl text-white">
            <Users className="w-6 h-6" />
          </div>
        </div>
        <div className="relative z-10">
          <p className="text-3xl font-bold text-white">{students.length}</p>
          <p className="text-white/80 text-sm">นักเรียน{user.advisoryClass ? `ห้อง ${user.advisoryClass}` : 'ในระบบ'}</p>
        </div>
      </div>

      {/* Stat 2: Tasks */}
      <div className="relative md:col-span-4 md:row-span-2 overflow-hidden rounded-3xl border border-amber-800 bg-gradient-to-br from-amber-700 to-orange-800 p-6 text-white shadow-sm flex flex-col justify-between">
        <FileSignature aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-3 h-28 w-28 text-white/10" />
        <div className="relative z-10 flex justify-between items-start mb-4 md:mb-0">
          <div className="p-3 bg-white/20 rounded-2xl text-white">
            <FileSignature className="w-6 h-6" />
          </div>
        </div>
        <div className="relative z-10">
          <p className="text-3xl font-bold text-white">-</p>
          <p className="text-white/80 text-sm">การบ้านรอตรวจ · ยังไม่มีข้อมูล</p>
        </div>
      </div>

      {/* Stat 3: Attendance */}
      <div className="relative md:col-span-4 md:row-span-2 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-lg flex flex-col justify-between">
        <ClipboardCheck aria-hidden="true" className="pointer-events-none absolute -bottom-5 -right-4 h-32 w-32 text-white/10" />
        <div className="relative z-10 flex justify-between items-start mb-4 md:mb-0">
          <p className="text-lg font-bold">สถานะเช็กชื่อ</p>
          <span className="px-2 py-1 bg-white/20 rounded text-[10px] uppercase font-bold tracking-widest">Today</span>
        </div>
        <div className="relative z-10 flex flex-col gap-2">
          <p className="text-xs opacity-80">เช็กชื่อแล้ว {records.length} จาก {students.length} คน</p>
          <div className="h-2 w-full bg-white/20 rounded-full overflow-hidden">
            <div className="h-full bg-white" style={{ width: `${completed}%` }}></div>
          </div>
          <p className="text-[10px] text-right font-bold tracking-widest">{completed}%</p>
        </div>
      </div>

      {/* Main Schedule */}
      <div className="md:col-span-8 md:row-span-4 bg-white rounded-3xl p-6 shadow-sm border border-slate-200 flex flex-col">
        <h3 className="font-bold text-slate-800 mb-6">📅 ตารางสอนวันนี้ · {new Date().toLocaleDateString('th-TH')}</h3>
        <div className="space-y-4 flex-1 overflow-y-auto pr-2">
          {todaysSchedule.map(item => <div key={item.id} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white p-4"><div className="w-16 text-sm font-bold text-slate-500">คาบ {item.period}</div><div className="min-w-0 flex-1"><h4 className="truncate font-bold text-slate-800">{item.subject}</h4><p className="mt-1 text-xs text-slate-500">ชั้น {item.className}</p></div></div>)}
          {todaysSchedule.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">ยังไม่มีตารางสอนที่กำหนดไว้สำหรับวันนี้</p>}
        </div>
      </div>

      {/* Announcements */}
      <div className="md:col-span-4 md:row-span-4 bg-white rounded-3xl p-6 shadow-sm border border-slate-200 flex flex-col">
        <h3 className="font-bold text-slate-800 mb-4">📢 ประกาศล่าสุด</h3>
        <div className="space-y-4 flex-1 overflow-y-auto">
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-100">
            <h5 className="text-rose-700 font-bold text-[10px] uppercase tracking-wider mb-1.5">ด่วนมาก</h5>
            <p className="text-sm text-slate-800 font-medium leading-tight">ส่งผลการเรียน ภาคเรียนที่ 1 ภายในวันศุกร์นี้</p>
            <p className="text-[10px] text-slate-400 mt-2">โดย Admin • 2 ชม. ที่แล้ว</p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <h5 className="text-slate-500 font-bold text-[10px] uppercase tracking-wider mb-1.5">ข่าวประชาสัมพันธ์</h5>
            <p className="text-sm text-slate-800 font-medium leading-tight">กำหนดการกิจกรรมวันไหว้ครู ประจำปีการศึกษา 2567</p>
            <p className="text-[10px] text-slate-400 mt-2">โดย งานกิจการนักเรียน • เมื่อวานนี้</p>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-slate-400 text-xs font-medium">
          <div className="flex items-center gap-1.5"><MessageSquare size={14} /> 4 ข้อความใหม่</div>
          <div className="flex -space-x-2">
            <div className="w-6 h-6 rounded-full bg-emerald-400 border-2 border-white"></div>
            <div className="w-6 h-6 rounded-full bg-slate-400 border-2 border-white"></div>
            <div className="w-6 h-6 rounded-full bg-amber-400 border-2 border-white"></div>
          </div>
        </div>
      </div>

    </div>
  );
}
