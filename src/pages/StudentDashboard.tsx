import React, { useEffect, useState } from 'react';
import { User } from '@/lib/types';
import { BookOpen, Calendar, Clock, Trophy, GraduationCap } from 'lucide-react';
import { useAttendanceSnapshot } from '@/lib/attendanceStore';
import { loadSchedules } from '@/lib/schoolStore';

export function StudentDashboard({ user }: { user: User }) {
  const attendance = useAttendanceSnapshot().filter(record => record.studentId === user.id && record.source === 'daily');
  const attended = attendance.filter(record => record.status === 'present' || record.status === 'late').length;
  const attendanceRate = attendance.length ? Math.round(attended / attendance.length * 100) : null;
  const [schedules, setSchedules] = useState<Array<{ id: string; day: string; period: number; className: string; subject: string; teacher: string }>>([]);
  useEffect(() => { loadSchedules().then(setSchedules).catch(() => undefined); }, []);
  const todayName = new Intl.DateTimeFormat('th-TH', { weekday: 'long' }).format(new Date());
  const dayMap: Record<string, string> = { 'วันจันทร์': 'จันทร์', 'วันอังคาร': 'อังคาร', 'วันพุธ': 'พุธ', 'วันพฤหัสบดี': 'พฤหัสบดี', 'วันศุกร์': 'ศุกร์' };
  const todaysSchedule = schedules.filter(item => item.day === dayMap[todayName] && item.className === user.class);
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 h-full md:grid-rows-6">
      
      {/* Welcome Banner */}
      <div className="md:col-span-12 md:row-span-2 bg-emerald-600 rounded-3xl p-8 text-white shadow-lg relative overflow-hidden flex flex-col justify-center">
        <div className="absolute -right-10 -top-10 w-48 h-48 bg-emerald-500 rounded-full opacity-50 blur-2xl pointer-events-none"></div>
        <div className="absolute right-20 -bottom-10 w-32 h-32 bg-emerald-400 rounded-full opacity-30 blur-xl pointer-events-none"></div>
        <GraduationCap aria-hidden="true" className="pointer-events-none absolute -bottom-8 right-4 h-40 w-40 text-white/10 md:right-12" />
        <div className="relative z-10">
          <h2 className="text-3xl md:text-4xl font-bold mb-2">👋 สวัสดี {user.name}</h2>
          <p className="text-emerald-100 font-medium text-lg">ชั้น {user.class || 'ไม่ระบุ'} | เลขที่ {user.studentNumber || '-'}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="relative md:col-span-3 md:row-span-2 overflow-hidden rounded-3xl border border-amber-100 bg-gradient-to-br from-amber-50 via-amber-50 to-white p-6 shadow-sm flex flex-col justify-between">
        <Trophy aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-3 h-28 w-28 text-amber-500/10" />
        <div className="relative z-10 p-3 bg-amber-100/80 rounded-2xl text-amber-600 w-fit mb-4">
          <Trophy className="w-6 h-6" />
        </div>
        <div className="relative z-10">
          <p className="text-3xl font-bold text-slate-800">-</p>
          <h4 className="text-slate-500 text-sm font-medium mt-1">GPA · ยังไม่มีข้อมูล</h4>
        </div>
      </div>
      
      <div className="relative md:col-span-3 md:row-span-2 overflow-hidden rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-emerald-50 to-white p-6 shadow-sm flex flex-col justify-between">
        <Clock aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-3 h-28 w-28 text-emerald-500/10" />
        <div className="relative z-10 p-3 bg-emerald-100/80 rounded-2xl text-emerald-600 w-fit mb-4">
          <Clock className="w-6 h-6" />
        </div>
        <div className="relative z-10">
          <p className="text-3xl font-bold text-slate-800">{attendanceRate === null ? '-' : `${attendanceRate}%`}</p>
          <h4 className="text-slate-500 text-sm font-medium mt-1">การเข้าเรียน</h4>
        </div>
      </div>
      
      <div className="relative md:col-span-3 md:row-span-2 overflow-hidden rounded-3xl border border-rose-100 bg-gradient-to-br from-rose-50 via-rose-50 to-white p-6 shadow-sm flex flex-col justify-between">
        <BookOpen aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-3 h-28 w-28 text-rose-500/10" />
        <div className="relative z-10 p-3 bg-rose-100/80 rounded-2xl text-rose-600 w-fit mb-4">
          <BookOpen className="w-6 h-6" />
        </div>
        <div className="relative z-10">
          <p className="text-3xl font-bold text-rose-700">-</p>
          <h4 className="text-rose-600/80 text-sm font-medium mt-1">งานที่ต้องส่ง · ยังไม่มีข้อมูล</h4>
        </div>
      </div>

      <div className="relative md:col-span-3 md:row-span-2 overflow-hidden rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50 via-violet-50 to-white p-6 shadow-sm flex flex-col justify-between">
        <Calendar aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-3 h-28 w-28 text-violet-500/10" />
        <div className="relative z-10 p-3 bg-violet-100/80 rounded-2xl text-violet-600 w-fit mb-4">
          <Calendar className="w-6 h-6" />
        </div>
        <div className="relative z-10">
          <p className="text-3xl font-bold text-slate-800">-</p>
          <h4 className="text-slate-500 text-sm font-medium mt-1">กิจกรรมเร็วๆนี้ · ยังไม่มีข้อมูล</h4>
        </div>
      </div>

      {/* Schedule */}
      <div className="md:col-span-12 md:row-span-2 bg-white rounded-3xl p-6 shadow-sm border border-slate-200 flex flex-col">
        <h3 className="font-bold text-slate-800 mb-4">📅 ตารางเรียนวันนี้</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
          {todaysSchedule.map((item, index) => <ClassItem key={item.id} time={`คาบ ${item.period}`} subject={item.subject} room={`ผู้สอน ${item.teacher}`} active={index === 0} />)}
          {todaysSchedule.length === 0 && <p className="col-span-full self-center rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">ยังไม่มีตารางเรียนที่กำหนดสำหรับวันนี้</p>}
        </div>
      </div>

    </div>
  );
}

function ClassItem({ time, subject, room, active }: any) {
  return (
    <div className={`flex flex-col p-5 rounded-2xl border ${active ? 'border-emerald-200 bg-emerald-50 shadow-sm' : 'border-slate-100 bg-slate-50'}`}>
      <div className="flex justify-between items-center mb-3">
        <span className={`text-xs font-bold px-2 py-1 rounded-md ${active ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-slate-500 border border-slate-200'}`}>
          {time}
        </span>
        {active && <span className="flex w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>}
      </div>
      <h4 className={`text-lg font-bold ${active ? 'text-emerald-900' : 'text-slate-800'}`}>{subject}</h4>
      <p className={`text-sm mt-1 ${active ? 'text-emerald-700/80' : 'text-slate-500'}`}>{room}</p>
    </div>
  );
}
