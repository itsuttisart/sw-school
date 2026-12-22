import { FormEvent, useEffect, useState } from 'react';
import { CalendarDays, Check, Clock, FileText, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { User } from '@/lib/types';
import { getLinkedStudents } from '@/lib/schoolStore';
import { useSchoolData } from '@/lib/useSchoolData';
import Swal from 'sweetalert2';

type LeaveStatus = 'pending' | 'approved' | 'rejected';
type LeaveRequest = { id: string; requesterId: string; requesterName: string; requesterRole: string; studentId?: string; studentName?: string; leaveType: string; startDate: string; endDate: string; reason: string; status: LeaveStatus; reviewerNote: string; createdAt: string };
const roleName: Record<string, string> = { student: 'นักเรียน', teacher: 'ครู', parent: 'ผู้ปกครอง' };

export function LeaveRequests({ user }: { user: User }) {
  const { users, masterData } = useSchoolData();
  const isAdmin = user.role === 'admin';
  const children = user.role === 'parent' ? getLinkedStudents(user.id) : [];
  const leaveTypes = (user.role === 'student' || user.role === 'parent' ? masterData.studentLeaveTypes : masterData.staffLeaveTypes).filter(item => item.active).map(item => item.name);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [leaveType, setLeaveType] = useState('');
  const [studentId, setStudentId] = useState(children[0]?.id || '');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!leaveTypes.includes(leaveType)) setLeaveType(leaveTypes[0] || '');
  }, [leaveTypes, leaveType]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase.from('leave_requests').select('*').order('created_at', { ascending: false }).then(({ data, error }) => {
      if (error) return;
      setRequests((data || []).map(row => {
        const requester = users.find(user => user.id === row.requester_id);
        const student = users.find(user => user.id === row.student_id);
        return {
          id: row.id,
          requesterId: row.requester_id,
          requesterName: requester?.name || 'ไม่พบชื่อผู้ยื่น',
          requesterRole: requester?.role || 'student',
          studentId: row.student_id || undefined,
          studentName: student?.name,
          leaveType: row.leave_type,
          startDate: row.start_date,
          endDate: row.end_date,
          reason: row.reason,
          status: row.status,
          reviewerNote: row.reviewer_note || '',
          createdAt: row.created_at
        };
      }));
    });
  }, [users]);

  const submitRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (endDate < startDate) {
      Swal.fire('ช่วงวันลาไม่ถูกต้อง', 'วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่มลา', 'warning');
      return;
    }
    if (!leaveTypes.includes(leaveType)) {
      Swal.fire('ไม่มีประเภทการลาที่ใช้งาน', 'กรุณาให้ผู้ดูแลเพิ่มหรือเปิดใช้งานประเภทการลาในข้อมูลพื้นฐาน', 'warning');
      return;
    }
    if (user.role === 'parent' && !children.some(child => child.id === studentId)) {
      Swal.fire('ยังไม่มีข้อมูลบุตร', 'บัญชีผู้ปกครองนี้ไม่มีรายชื่อนักเรียนที่ผูกไว้', 'warning');
      return;
    }
    const student = children.find(child => child.id === studentId);
    const record: LeaveRequest = {
      id: crypto.randomUUID(), requesterId: user.id, requesterName: user.name, requesterRole: user.role,
      studentId: student?.id, studentName: student?.name, leaveType, startDate, endDate, reason: reason.trim(),
      status: 'pending', reviewerNote: '', createdAt: new Date().toISOString()
    };
    if (!isSupabaseConfigured || !supabase) {
      Swal.fire('ไม่สามารถส่งคำขอ', 'ยังไม่ได้เชื่อมต่อ Supabase', 'error');
      return;
    }
    const { data, error } = await supabase.from('leave_requests').insert({
      requester_id: user.id,
      student_id: student?.id || null,
      leave_type: leaveType,
      start_date: startDate,
      end_date: endDate,
      reason: reason.trim(),
      status: 'pending'
    }).select('*').single();
    if (error) { Swal.fire('ส่งคำขอไม่สำเร็จ', error.message, 'error'); return; }
    setRequests(current => [{ ...record, id: data.id }, ...current]);
    setStartDate(''); setEndDate(''); setReason('');
    Swal.fire({ title: 'ส่งคำขอลาแล้ว', text: 'ตรวจสอบสถานะได้จากรายการด้านล่าง', icon: 'success', timer: 1400, showConfirmButton: false });
  };

  const reviewRequest = async (request: LeaveRequest, status: Exclude<LeaveStatus, 'pending'>) => {
    const result = await Swal.fire({
      title: status === 'approved' ? 'อนุมัติคำขอลา?' : 'ไม่อนุมัติคำขอลา?',
      input: 'textarea', inputLabel: 'หมายเหตุผู้พิจารณา (ไม่บังคับ)', inputPlaceholder: 'บันทึกเหตุผลหรือหมายเหตุ',
      showCancelButton: true, confirmButtonText: status === 'approved' ? 'อนุมัติ' : 'ไม่อนุมัติ', cancelButtonText: 'กลับ'
    });
    if (result.isConfirmed && isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('leave_requests').update({ status, reviewer_note: String(result.value || '').trim(), reviewed_by: user.id }).eq('id', request.id);
      if (error) { Swal.fire('บันทึกผลไม่สำเร็จ', error.message, 'error'); return; }
      setRequests(current => current.map(item => item.id === request.id ? { ...item, status, reviewerNote: String(result.value || '').trim() } : item));
    }
  };

  const cancelRequest = async (request: LeaveRequest) => {
    const result = await Swal.fire({ title: 'ยกเลิกคำขอ?', text: 'ยกเลิกได้เฉพาะคำขอที่ยังรอพิจารณา', icon: 'question', showCancelButton: true, confirmButtonText: 'ยกเลิกคำขอ', cancelButtonText: 'กลับ' });
    if (result.isConfirmed && isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('leave_requests').delete().eq('id', request.id);
      if (error) { Swal.fire('ยกเลิกไม่สำเร็จ', error.message, 'error'); return; }
      setRequests(current => current.filter(item => item.id !== request.id));
    }
  };

  const visibleRequests = isAdmin ? requests : requests.filter(request => request.requesterId === user.id);
  const statusText = (status: LeaveStatus) => status === 'approved' ? 'อนุมัติแล้ว' : status === 'rejected' ? 'ไม่อนุมัติ' : 'รอพิจารณา';
  const statusStyle = (status: LeaveStatus) => status === 'approved' ? 'bg-emerald-50 text-emerald-700' : status === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:rounded-3xl md:p-8">
      <header className="mb-6"><h2 className="flex items-center gap-2 text-xl font-bold text-slate-800 md:text-2xl"><CalendarDays className="text-emerald-600" />{isAdmin ? 'จัดการคำขอลา' : 'ยื่นคำขอลา'}</h2><p className="mt-1 text-sm text-slate-500">{isAdmin ? 'ตรวจสอบคำขอและบันทึกผลการพิจารณา' : 'ส่งคำขอลาและติดตามสถานะการพิจารณา'}</p></header>
      {!isAdmin && <form onSubmit={submitRequest} className="mb-7 grid grid-cols-1 gap-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 md:grid-cols-2">
        {user.role === 'parent' && <label className="text-sm font-semibold text-slate-700 md:col-span-2">นักเรียน<select required value={studentId} onChange={event => setStudentId(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3">{children.map(child => <option key={child.id} value={child.id}>{child.name} · {child.studentId} · {child.class}</option>)}</select>{children.length === 0 && <span className="mt-1 block text-xs font-normal text-rose-600">ไม่พบบุตรที่ผูกกับบัญชีนี้</span>}</label>}
        <label className="text-sm font-semibold text-slate-700">ประเภทการลา<select required value={leaveType} onChange={event => setLeaveType(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3"><option value="">เลือกประเภทการลา</option>{leaveTypes.map(type => <option key={type}>{type}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold text-slate-700">วันเริ่ม<Input required type="date" value={startDate} onChange={event => setStartDate(event.target.value)} /></label><label className="text-sm font-semibold text-slate-700">วันสิ้นสุด<Input required type="date" min={startDate || undefined} value={endDate} onChange={event => setEndDate(event.target.value)} /></label></div>
        <label className="text-sm font-semibold text-slate-700 md:col-span-2">เหตุผลการลา<textarea required minLength={4} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} placeholder="ระบุเหตุผลและข้อมูลประกอบ" className="mt-1 min-h-24 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm" /></label>
        <div className="flex items-center justify-between gap-3 md:col-span-2"><p className="text-xs text-slate-500">ผู้ยื่น: {user.name} · {roleName[user.role]}</p><Button type="submit" disabled={user.role === 'parent' && children.length === 0}><Send size={16} className="mr-2" />ส่งคำขอ</Button></div>
      </form>}
      <div className="mb-3 flex items-center gap-2 font-bold text-slate-800"><FileText size={18} />{isAdmin ? 'คำขอทั้งหมด' : 'ประวัติคำขอของฉัน'}<span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{visibleRequests.length}</span></div>
      <div className="space-y-3">{visibleRequests.map(request => <article key={request.id} className="rounded-xl border border-slate-200 p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle(request.status)}`}>{request.status === 'approved' ? <Check size={14} /> : request.status === 'rejected' ? <X size={14} /> : <Clock size={14} />}{statusText(request.status)}</span><span className="text-xs text-slate-500">ยื่นเมื่อ {new Date(request.createdAt).toLocaleDateString('th-TH')}</span></div><h3 className="mt-2 font-bold text-slate-800">{request.leaveType} · {request.startDate} ถึง {request.endDate}</h3><p className="text-sm text-slate-600">ผู้ยื่น {request.requesterName} ({roleName[request.requesterRole]}){request.studentName ? ` · นักเรียน ${request.studentName}` : ''}</p><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{request.reason}</p>{request.reviewerNote && <p className="mt-2 rounded-lg bg-slate-50 p-2 text-sm text-slate-600">หมายเหตุ: {request.reviewerNote}</p>}</div>
          {isAdmin && request.status === 'pending' && <div className="flex shrink-0 gap-2"><Button type="button" size="sm" onClick={() => void reviewRequest(request, 'approved')}><Check size={15} className="mr-1" />อนุมัติ</Button><Button type="button" size="sm" className="bg-rose-600 hover:bg-rose-700" onClick={() => void reviewRequest(request, 'rejected')}><X size={15} className="mr-1" />ไม่อนุมัติ</Button></div>}
          {!isAdmin && request.status === 'pending' && <Button type="button" variant="outline" size="sm" onClick={() => void cancelRequest(request)}>ยกเลิกคำขอ</Button>}
        </div></article>)}{visibleRequests.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">{isAdmin ? 'ยังไม่มีคำขอลา' : 'คุณยังไม่มีประวัติการยื่นลา'}</p>}</div>
    </section>
  );
}