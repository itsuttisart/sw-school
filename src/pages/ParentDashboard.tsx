import React, { useEffect, useState } from 'react';
import { User } from '@/lib/types';
import { useSchoolData } from '@/lib/useSchoolData';
import { BookOpen, Calendar, Clock, Trophy, MapPin, Heart, AlertTriangle } from 'lucide-react';
import { useAttendanceSnapshot } from '@/lib/attendanceStore';
import { loadSchedules } from '@/lib/schoolStore';

export function ParentDashboard({ user }: { user: User }) {
  const { users } = useSchoolData();
  const attendance = useAttendanceSnapshot();
  const children = users.filter(child => child.role === 'student' && child.parentIds?.includes(user.id));
  const today = new Date().toISOString().slice(0, 10);
  const todayStatuses = children.map(child => ({ child, record: attendance.find(item => item.studentId === child.id && item.date === today && item.source === 'daily') }));
  const [schedules, setSchedules] = useState<Array<{ id: string; day: string; period: number; className: string; subject: string }>>([]);
  useEffect(() => { loadSchedules().then(setSchedules).catch(() => undefined); }, []);
  const dayName = new Intl.DateTimeFormat('th-TH', { weekday: 'long' }).format(new Date());
  const dayMap: Record<string, string> = { 'วันจันทร์': 'จันทร์', 'วันอังคาร': 'อังคาร', 'วันพุธ': 'พุธ', 'วันพฤหัสบดี': 'พฤหัสบดี', 'วันศุกร์': 'ศุกร์', 'วันเสาร์': 'เสาร์', 'วันอาทิตย์': 'อาทิตย์' };
  const childSchedules = schedules.filter(item => item.day === dayMap[dayName] && children.some(child => child.class === item.className));

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 h-full md:grid-rows-6">
      
      {/* Student Profile */}
      <div className="md:col-span-4 md:row-span-4 bg-white rounded-3xl p-6 shadow-sm border border-slate-200 flex flex-col">
        <h3 className="font-bold text-slate-800 mb-6 flex items-center justify-between">
          <span>ข้อมูลนักเรียนในความดูแล</span>
        </h3>
        {children.map(child => (
          <div key={child.id} className="flex flex-col items-center flex-1 justify-center py-4">
            <div className="w-24 h-24 rounded-full bg-emerald-100 border-4 border-emerald-50 flex items-center justify-center text-emerald-600 font-bold text-3xl mb-4 shadow-inner">
              {child.name.charAt(0)}
            </div>
            <h4 className="text-xl font-bold text-slate-800 text-center">{child.name}</h4>
            <p className="text-sm text-slate-500 mt-1">ชั้น {child.class}</p>
            
            <div className="w-full mt-8 grid grid-cols-2 gap-3">
               <div className="relative overflow-hidden bg-gradient-to-br from-amber-700 to-orange-800 p-3 rounded-2xl border border-amber-800 flex flex-col items-center text-white">
                 <Trophy aria-hidden="true" className="pointer-events-none absolute -bottom-2 -right-2 h-12 w-12 text-white/10" />
                 <Trophy size={20} className="text-white mb-1" />
                 <span className="relative z-10 text-[10px] font-bold text-white/80 uppercase">เกรดเฉลี่ย</span>
                 <span className="relative z-10 text-lg font-bold text-white">-</span>
               </div>
               <div className="relative overflow-hidden bg-gradient-to-br from-emerald-600 to-emerald-700 p-3 rounded-2xl border border-emerald-700 flex flex-col items-center text-white">
                 <Clock aria-hidden="true" className="pointer-events-none absolute -bottom-2 -right-2 h-12 w-12 text-white/10" />
                 <Clock size={20} className="text-white mb-1" />
                 <span className="relative z-10 text-[10px] font-bold text-white/80 uppercase">เข้าเรียน</span>
                 <span className="relative z-10 text-lg font-bold text-white">{(() => { const records = attendance.filter(record => record.studentId === child.id && record.source === 'daily'); return records.length ? `${Math.round(records.filter(record => record.status === 'present' || record.status === 'late').length / records.length * 100)}%` : '-' })()}</span>
               </div>
            </div>
          </div>
        ))}
      </div>

      {/* Today's Status */}
      <div className="md:col-span-8 md:row-span-2 bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-6 text-white shadow-lg flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-emerald-500 rounded-full opacity-50 blur-2xl pointer-events-none"></div>
        <MapPin aria-hidden="true" className="pointer-events-none absolute -bottom-8 right-4 h-36 w-36 text-white/10" />
        <div className="flex justify-between items-start z-10 relative">
          <div>
            <h3 className="text-xl font-bold mb-1">สถานะการมาเรียนวันนี้</h3>
            <p className="text-emerald-100 text-sm">{todayStatuses.filter(item => item.record?.status === 'present' || item.record?.status === 'late').length} จาก {children.length} คน มีบันทึกมาเรียน</p>
          </div>
          <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-sm">
            <MapPin className="w-6 h-6 text-white" />
          </div>
        </div>
        <div className="z-10 relative mt-4 md:mt-0">
          <p className="text-sm font-medium opacity-90">สถานะรายคน:</p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">{todayStatuses.map(({ child, record }) => <p key={child.id} className="text-sm font-bold">{child.name}: {record?.status === 'present' ? 'มาเรียน' : record?.status === 'late' ? 'มาสาย' : record?.status === 'absent' ? 'ขาดเรียน' : record?.status === 'leave' ? 'ลา' : 'ยังไม่มีบันทึก'}</p>)}</div>
        </div>
      </div>

      {/* Notices */}
      <div className="relative md:col-span-4 md:row-span-2 overflow-hidden rounded-3xl border border-rose-700 bg-gradient-to-br from-rose-600 to-rose-700 p-6 text-white shadow-sm flex flex-col justify-between">
        <AlertTriangle aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-3 h-28 w-28 text-white/10" />
        <div className="relative z-10 flex justify-between items-start mb-4">
          <div className="p-3 bg-white/20 rounded-2xl text-white">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <span className="text-xs font-bold text-white/80 uppercase">Action Needed</span>
        </div>
        <div className="relative z-10">
          <p className="text-lg font-bold text-white">-</p>
          <p className="text-white/80 text-sm mt-1">ยังไม่มีข้อมูลรายการค้างชำระ</p>
        </div>
      </div>

      {/* Health */}
      <div className="relative md:col-span-4 md:row-span-2 overflow-hidden rounded-3xl border border-violet-700 bg-gradient-to-br from-violet-600 to-indigo-700 p-6 text-white shadow-sm flex flex-col justify-between">
        <Heart aria-hidden="true" className="pointer-events-none absolute -bottom-4 -right-3 h-28 w-28 text-white/10" />
        <div className="relative z-10 flex justify-between items-start mb-4">
          <div className="p-3 bg-white/20 rounded-2xl text-white">
            <Heart className="w-6 h-6" />
          </div>
          <span className="text-xs font-bold text-white/80">อัปเดตล่าสุด: เมื่อวาน</span>
        </div>
        <div className="relative z-10">
          <p className="text-lg font-bold text-white">ปกติ</p>
          <p className="text-white/80 text-sm mt-1">บันทึกสุขภาพและโภชนาการ</p>
        </div>
      </div>

      {/* Announcements */}
      <div className="md:col-span-12 md:row-span-2 bg-white rounded-3xl p-6 shadow-sm border border-slate-200 flex flex-col">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-bold text-slate-800">📅 ตารางเรียนวันนี้</h3>
        </div>
        <div className="flex-1 flex flex-col gap-4 overflow-y-auto">
             {childSchedules.map(item => <div key={item.id} className="bg-slate-50 p-4 rounded-xl border border-slate-100"><h5 className="font-bold text-slate-800 mb-1">{item.subject}</h5><p className="text-xs text-slate-500">ชั้น {item.className} · คาบ {item.period}</p></div>)}
             {childSchedules.length === 0 && <p className="py-6 text-center text-sm text-slate-500">ยังไม่มีตารางเรียนของบุตรในวันนี้</p>}
        </div>
      </div>

    </div>
  );
}
