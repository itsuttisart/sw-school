import React, { useEffect, useState } from 'react';
import { 
  Building, Map, Clock, Users, QrCode, Calendar, 
  Briefcase, BookOpen, Layers, Save, Plus, Edit2, Trash2 
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import Swal from 'sweetalert2';
import { loadAdminSettings, saveAdminSettings } from '@/lib/schoolStore';

import { AdminManageSchoolInfo } from './admin/ManageSchoolInfo';
import { AdminManageMasterData } from './admin/ManageMasterData';
import { AdminManageEducationLevels } from './admin/ManageEducationLevels';
import { AdminManageAcademicYears } from './admin/ManageAcademicYears';
import { AdminManagePeriods } from './admin/ManagePeriods';
import { AdminManageClasses } from './admin/ManageClasses';
import { AdminRoleManagement } from './admin/RoleManagement';
import { useSchoolData } from '@/lib/useSchoolData';
import { Building2, Database, School, ShieldCheck, Settings } from 'lucide-react';
import { DEFAULT_STUDENT_PREFIXES, DEFAULT_TEACHER_PREFIXES, getPersonPrefixes } from '@/lib/personPrefixes';

const SCHOOL_DAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'];

export function AdminSettings() {
  const [activeTab, setActiveTab] = useState('school_info');
  
  // Dummy State for various configs
  const [studentTimes, setStudentTimes] = useState({ arrival: '07:30', late: '08:00', departure: '15:30' });
  const [staffGroups, setStaffGroups] = useState([{ id: 1, name: 'ครูผู้สอน', in: '07:30', out: '16:30' }, { id: 2, name: 'ธุรการ', in: '08:00', out: '17:00' }]);
  const [periods, setPeriods] = useState([{ id: 1, name: 'คาบที่ 1', start: '08:30', end: '09:20' }, { id: 2, name: 'คาบที่ 2', start: '09:20', end: '10:10' }]);
  const [positions, setPositions] = useState([{ id: 1, name: 'ครูสอนศาสนา' }, { id: 2, name: 'ครูสอนสามัญ' }]);
  const [classrooms, setClassrooms] = useState([{ id: 1, level: 'ม.1', room: '1/1' }, { id: 2, level: 'ม.1', room: '1/2' }]);
  const [workingDays, setWorkingDays] = useState(['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์']);
  const [teacherPrefixes, setTeacherPrefixes] = useState(DEFAULT_TEACHER_PREFIXES);
  const [studentPrefixes, setStudentPrefixes] = useState(DEFAULT_STUDENT_PREFIXES);
  const [newTeacherPrefix, setNewTeacherPrefix] = useState('');
  const [newStudentPrefix, setNewStudentPrefix] = useState('');
  const [leaveApprovers, setLeaveApprovers] = useState({ leaveEndorserId: '', leaveApproverId: '' });
  const [leaveEndorserSearch, setLeaveEndorserSearch] = useState('');
  const [leaveApproverSearch, setLeaveApproverSearch] = useState('');
  const { users } = useSchoolData();
  const staffAccounts = users.filter(user => user.role === 'teacher' || user.role === 'admin');
  const filterStaffAccounts = (query: string, selectedId: string) => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return staffAccounts.filter(account => account.id === selectedId || !normalizedQuery || [
      account.name,
      account.teacherId,
      account.position,
      account.department
    ].some(value => String(value || '').toLocaleLowerCase().includes(normalizedQuery)));
  };

  const persistAdminSettings = async (overrides: Record<string, unknown> = {}) => {
    const saved = await saveAdminSettings({
      studentTimes, staffGroups, periods, positions, classrooms, workingDays, teacherPrefixes, studentPrefixes, ...leaveApprovers, ...overrides,
    });
    if (!saved) throw new Error('ยังไม่ได้เชื่อมต่อ Supabase จึงบันทึกการตั้งค่าไม่ได้');
  };

  useEffect(() => {
    loadAdminSettings<{
      studentTimes: typeof studentTimes;
      staffGroups: typeof staffGroups;
      periods: typeof periods;
      positions: typeof positions;
      classrooms: typeof classrooms;
      workingDays: string[];
      teacherPrefixes: string[];
      studentPrefixes: string[];
      leaveEndorserId: string;
      leaveApproverId: string;
    }>({
      studentTimes,
      staffGroups,
      periods,
      positions,
      classrooms,
      workingDays,
      teacherPrefixes: DEFAULT_TEACHER_PREFIXES,
      studentPrefixes: DEFAULT_STUDENT_PREFIXES,
      ...leaveApprovers
    }).then((saved) => {
      setStudentTimes(saved.studentTimes);
      setStaffGroups(saved.staffGroups);
      setPeriods(saved.periods);
      setPositions(saved.positions);
      setClassrooms(saved.classrooms);
      setWorkingDays(saved.workingDays);
      setTeacherPrefixes(getPersonPrefixes(saved.teacherPrefixes, DEFAULT_TEACHER_PREFIXES));
      setStudentPrefixes(getPersonPrefixes(saved.studentPrefixes, DEFAULT_STUDENT_PREFIXES));
      setLeaveApprovers({ leaveEndorserId: saved.leaveEndorserId, leaveApproverId: saved.leaveApproverId });
    }).catch(() => undefined);
  }, []);

  const saveSuccess = async () => {
    try {
      await persistAdminSettings();
      Swal.fire({ icon: 'success', title: 'บันทึกสำเร็จ', timer: 1500, showConfirmButton: false });
    } catch (error) {
      Swal.fire('บันทึกไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
    }
  };

  const handleAddGroup = () => {
    Swal.fire({
      title: 'เพิ่มกลุ่มบุคลากร',
      html: `
        <div class="text-left mb-4">
          <label class="block text-sm font-medium text-slate-700 mb-1">ชื่อกลุ่ม</label>
          <input id="group-name" class="swal2-input !w-full !m-0 bg-slate-50" placeholder="เช่น ครูสอนศาสนา, ธุรการ">
        </div>
        <div class="grid grid-cols-2 gap-4 text-left">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">เวลาเข้างาน</label>
            <input type="time" id="group-in" class="swal2-input !w-full !m-0 bg-slate-50" value="07:30">
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">เวลาเลิกงาน</label>
            <input type="time" id="group-out" class="swal2-input !w-full !m-0 bg-slate-50" value="16:30">
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#10b981',
      preConfirm: () => {
        const name = (document.getElementById('group-name') as HTMLInputElement).value;
        if (!name) Swal.showValidationMessage('กรุณากรอกชื่อกลุ่ม');
        return true;
      }
    }).then(async (result) => {
      if (result.isConfirmed) {
        const name = String((document.getElementById('group-name') as HTMLInputElement)?.value || '').trim();
        const start = String((document.getElementById('group-in') as HTMLInputElement)?.value || '');
        const end = String((document.getElementById('group-out') as HTMLInputElement)?.value || '');
        if (!name) return;
        const nextStaffGroups = [...staffGroups, { id: Date.now(), name, in: start, out: end }];
        try {
          await persistAdminSettings({ staffGroups: nextStaffGroups });
          setStaffGroups(nextStaffGroups);
          Swal.fire({ icon: 'success', title: 'เพิ่มกลุ่มสำเร็จ', timer: 1500, showConfirmButton: false });
        } catch (error) {
          Swal.fire('เพิ่มกลุ่มไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
        }
      }
    });
  };

  const handleAddPeriod = () => {
    Swal.fire({
      title: 'เพิ่มคาบเรียน',
      html: `
        <div class="text-left mb-4">
          <label class="block text-sm font-medium text-slate-700 mb-1">ชื่อคาบเรียน</label>
          <input id="period-name" class="swal2-input !w-full !m-0 bg-slate-50" placeholder="เช่น คาบที่ 1, พักกลางวัน">
        </div>
        <div class="grid grid-cols-2 gap-4 text-left">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">เวลาเริ่ม</label>
            <input type="time" id="period-start" class="swal2-input !w-full !m-0 bg-slate-50" value="08:30">
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">เวลาสิ้นสุด</label>
            <input type="time" id="period-end" class="swal2-input !w-full !m-0 bg-slate-50" value="09:20">
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#10b981',
    }).then(async (result) => {
      if (result.isConfirmed) {
        const name = String((document.getElementById('period-name') as HTMLInputElement)?.value || '').trim();
        const start = String((document.getElementById('period-start') as HTMLInputElement)?.value || '');
        const end = String((document.getElementById('period-end') as HTMLInputElement)?.value || '');
        if (!name) return;
        const nextPeriods = [...periods, { id: Date.now(), name, start, end }];
        try {
          await persistAdminSettings({ periods: nextPeriods });
          setPeriods(nextPeriods);
          Swal.fire({ icon: 'success', title: 'เพิ่มคาบเรียนสำเร็จ', timer: 1500, showConfirmButton: false });
        } catch (error) {
          Swal.fire('เพิ่มคาบเรียนไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
        }
      }
    });
  };

  const handleAddPosition = () => {
    Swal.fire({
      title: 'เพิ่มตำแหน่งบุคลากร',
      input: 'text',
      inputPlaceholder: 'ชื่อตำแหน่ง เช่น ครูแนะแนว',
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#10b981',
      inputValidator: (value) => {
        if (!value) return 'กรุณากรอกชื่อตำแหน่ง';
        return null;
      }
    }).then(async (result) => {
      if (result.isConfirmed) {
        const name = String(result.value || '').trim();
        if (!name) return;
        const nextPositions = [...positions, { id: Date.now(), name }];
        try {
          await persistAdminSettings({ positions: nextPositions });
          setPositions(nextPositions);
          Swal.fire({ icon: 'success', title: 'เพิ่มตำแหน่งสำเร็จ', timer: 1500, showConfirmButton: false });
        } catch (error) {
          Swal.fire('เพิ่มตำแหน่งไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
        }
      }
    });
  };

  const handleAddClassroom = () => {
    Swal.fire({
      title: 'เพิ่มระดับชั้นและห้องเรียน',
      html: `
        <div class="grid grid-cols-2 gap-4 text-left">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">ระดับชั้น</label>
            <select id="class-level" class="swal2-select !w-full !m-0 !text-sm bg-slate-50">
              <option value="ม.1">มัธยมศึกษาปีที่ 1</option>
              <option value="ม.2">มัธยมศึกษาปีที่ 2</option>
              <option value="ม.3">มัธยมศึกษาปีที่ 3</option>
              <option value="ม.4">มัธยมศึกษาปีที่ 4</option>
              <option value="ม.5">มัธยมศึกษาปีที่ 5</option>
              <option value="ม.6">มัธยมศึกษาปีที่ 6</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1">ห้องที่</label>
            <input type="number" id="class-room" class="swal2-input !w-full !m-0 bg-slate-50" min="1" max="20" placeholder="เช่น 1, 2">
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#10b981',
    }).then(async (result) => {
      if (result.isConfirmed) {
        const level = String((document.getElementById('class-level') as HTMLSelectElement)?.value || '');
        const room = String((document.getElementById('class-room') as HTMLInputElement)?.value || '').trim();
        if (!level || !room) return;
        const nextClassrooms = [...classrooms, { id: Date.now(), level, room }];
        try {
          await persistAdminSettings({ classrooms: nextClassrooms });
          setClassrooms(nextClassrooms);
          Swal.fire({ icon: 'success', title: 'เพิ่มห้องเรียนสำเร็จ', timer: 1500, showConfirmButton: false });
        } catch (error) {
          Swal.fire('เพิ่มห้องเรียนไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
        }
      }
    });
  };

  const editPosition = async (position: { id: number; name: string }) => {
    const result = await Swal.fire({
      title: 'แก้ไขตำแหน่งบุคลากร',
      input: 'text',
      inputValue: position.name,
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก',
      inputValidator: value => value.trim() ? null : 'กรุณากรอกชื่อตำแหน่ง'
    });
    if (!result.isConfirmed) return;
    const nextPositions = positions.map(item => item.id === position.id ? { ...item, name: result.value.trim() } : item);
    try {
      await persistAdminSettings({ positions: nextPositions });
      setPositions(nextPositions);
    } catch (error) {
      Swal.fire('บันทึกตำแหน่งไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
    }
  };

  const deletePosition = async (position: { id: number; name: string }) => {
    const result = await Swal.fire({ title: `ลบตำแหน่ง “${position.name}”?`, icon: 'warning', showCancelButton: true, confirmButtonText: 'ลบ', cancelButtonText: 'ยกเลิก' });
    if (!result.isConfirmed) return;
    const nextPositions = positions.filter(item => item.id !== position.id);
    try {
      await persistAdminSettings({ positions: nextPositions });
      setPositions(nextPositions);
    } catch (error) {
      Swal.fire('ลบตำแหน่งไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
    }
  };

  const saveLeaveApprovers = async () => {
    if (leaveApprovers.leaveEndorserId && leaveApprovers.leaveEndorserId === leaveApprovers.leaveApproverId) {
      Swal.fire('เลือกบัญชีไม่ถูกต้อง', 'ผู้เห็นชอบและผู้อนุมัติต้องเป็นคนละบัญชี', 'warning');
      return;
    }
    try {
      await persistAdminSettings(leaveApprovers);
      Swal.fire({ icon: 'success', title: 'บันทึกผู้พิจารณาคำขอลาแล้ว', timer: 1500, showConfirmButton: false });
    } catch (error) {
      Swal.fire('บันทึกไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
    }
  };

  const saveWorkingDays = async () => {
    if (!workingDays.length) {
      Swal.fire('ตั้งค่าวันเรียนไม่ครบ', 'ต้องเลือกวันเรียนอย่างน้อย 1 วัน', 'warning');
      return;
    }
    try {
      await persistAdminSettings({ workingDays });
      Swal.fire({ icon: 'success', title: 'บันทึกวันเรียนแล้ว', timer: 1500, showConfirmButton: false });
    } catch (error) {
      Swal.fire('บันทึกวันเรียนไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
    }
  };

  const addPrefix = (value: string, setValue: React.Dispatch<React.SetStateAction<string>>, prefixes: string[], setPrefixes: React.Dispatch<React.SetStateAction<string[]>>) => {
    const prefix = value.trim();
    if (!prefix) return;
    if (prefixes.some(item => item.toLocaleLowerCase() === prefix.toLocaleLowerCase())) {
      Swal.fire('มีคำนำหน้านี้แล้ว', 'กรุณาระบุคำนำหน้าที่ไม่ซ้ำกัน', 'warning');
      return;
    }
    setPrefixes(current => [...current, prefix]);
    setValue('');
  };

  const savePrefixes = async () => {
    const nextTeacherPrefixes = getPersonPrefixes(teacherPrefixes, []);
    const nextStudentPrefixes = getPersonPrefixes(studentPrefixes, []);
    if (!nextTeacherPrefixes.length || !nextStudentPrefixes.length) {
      Swal.fire('ตั้งค่าคำนำหน้าไม่ครบ', 'ต้องมีคำนำหน้าอย่างน้อย 1 รายการสำหรับครูและนักเรียน', 'warning');
      return;
    }
    try {
      await persistAdminSettings({ teacherPrefixes: nextTeacherPrefixes, studentPrefixes: nextStudentPrefixes });
      setTeacherPrefixes(nextTeacherPrefixes);
      setStudentPrefixes(nextStudentPrefixes);
      Swal.fire({ icon: 'success', title: 'บันทึกคำนำหน้าแล้ว', timer: 1500, showConfirmButton: false });
    } catch (error) {
      Swal.fire('บันทึกคำนำหน้าไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
    }
  };

  const handleManageTeacherSchedule = () => {
    Swal.fire({
      title: 'ตั้งค่าโครงสร้างการสอน',
      html: 'ระบบกำลังดึงข้อมูลตำแหน่งครูศาสนาและสามัญ...<br/>เพื่อนำไปสร้างเทมเพลตตารางสอน',
      timer: 2000,
      timerProgressBar: true,
      didOpen: () => Swal.showLoading()
    }).then(() => {
      Swal.fire({
        icon: 'success',
        title: 'พร้อมจัดการตารางสอน',
        text: 'ระบบได้สร้างโครงสร้างพื้นฐานสำหรับลงตารางเรียนเรียบร้อยแล้ว'
      });
    });
  };

  const renderTabButton = (id: string, icon: React.ReactNode, label: string) => (
    <button 
      onClick={() => setActiveTab(id)}
      className={`flex items-center gap-2 p-3 rounded-xl font-bold text-sm transition-colors w-full text-left ${activeTab === id ? 'bg-emerald-50 text-emerald-700 shadow-sm border border-emerald-100' : 'text-slate-600 hover:bg-slate-50'}`}
    >
      {icon} {label}
    </button>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 min-h-[80vh]">
      <div className="md:col-span-3">
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200 sticky top-4 max-h-[85vh] overflow-y-auto">
          <h3 className="font-bold text-slate-800 px-3 mb-4 text-lg">ตั้งค่าระบบทั้งหมด</h3>
          <nav className="flex flex-col gap-1.5">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2 mt-2">ข้อมูลองค์กร</div>
            {renderTabButton('school_info', <Building2 size={18} />, 'ข้อมูลโรงเรียน')}
            {renderTabButton('master_data', <Database size={18} />, 'ข้อมูลพื้นฐาน')}
            {renderTabButton('edu_levels', <Layers size={18} />, 'จัดการระดับการศึกษา')}
            {renderTabButton('academic_years', <Calendar size={18} />, 'จัดการปีการศึกษา')}
            {renderTabButton('periods', <Clock size={18} />, 'จัดการคาบเรียน')}
            {renderTabButton('classrooms', <School size={18} />, 'จัดการห้องเรียน')}
            {renderTabButton('roles', <ShieldCheck size={18} />, 'จัดการสิทธิ์/บทบาท')}
            {renderTabButton('prefixes', <Users size={18} />, 'คำนำหน้าครู/นักเรียน')}
            {renderTabButton('leave_approvers', <Users size={18} />, 'ผู้พิจารณาการลา')}
            {renderTabButton('working_days', <Calendar size={18} />, 'วันเรียน')}
            
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2 mt-4">การตั้งค่าอื่นๆ</div>
            {renderTabButton('student_time', <Clock size={18} />, 'เวลามาโรงเรียน')}
            {renderTabButton('staff_groups', <Users size={18} />, 'เวลาบุคลากร')}
            {renderTabButton('checkin_sys', <QrCode size={18} />, 'ระบบเช็คอิน')}
            {renderTabButton('positions', <Briefcase size={18} />, 'ตำแหน่งบุคลากร')}
            {renderTabButton('teacher_schedule', <BookOpen size={18} />, 'ผูกตารางสอน')}
            {renderTabButton('auto_schedule', <Building size={18} />, 'จัดตารางอัตโนมัติ')}
          </nav>
        </div>
      </div>
      

      <div className="md:col-span-9">
        {['student_time', 'staff_groups', 'checkin_sys', 'positions', 'teacher_schedule', 'auto_schedule', 'leave_approvers', 'working_days', 'prefixes'].includes(activeTab) ? (
          <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
        
        {/* Tab: Student Time */}
        {activeTab === 'student_time' && (
          <div className="animate-in fade-in duration-300">
            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2"><Clock className="text-emerald-500" /> จัดการเวลามาโรงเรียน (นักเรียน)</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">เวลาเริ่มสแกนมาเรียน</label>
                <Input type="time" value={studentTimes.arrival} onChange={e => setStudentTimes({...studentTimes, arrival: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">เวลาที่ถือว่า "สาย"</label>
                <Input type="time" value={studentTimes.late} onChange={e => setStudentTimes({...studentTimes, late: e.target.value})} />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">เวลาเลิกเรียน (สแกนกลับ)</label>
                <Input type="time" value={studentTimes.departure} onChange={e => setStudentTimes({...studentTimes, departure: e.target.value})} />
              </div>
            </div>
            <Button onClick={saveSuccess} className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"><Save size={18} className="mr-2"/> บันทึกการตั้งค่าเวลา</Button>
          </div>
        )}

        {/* Tab: Staff Groups */}
        {activeTab === 'staff_groups' && (
          <div className="animate-in fade-in duration-300">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2"><Users className="text-emerald-500" /> จัดการกลุ่มบุคลากร</h2>
              <Button onClick={handleAddGroup} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"><Plus size={16} className="mr-1"/> เพิ่มกลุ่มใหม่</Button>
            </div>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-xs">
                  <tr><th className="px-4 py-3">ชื่อกลุ่ม</th><th className="px-4 py-3 text-center">เวลาเข้างาน</th><th className="px-4 py-3 text-center">เวลาเลิกงาน</th><th className="px-4 py-3 text-right">จัดการ</th></tr>
                </thead>
                <tbody>
                  {staffGroups.map(group => (
                    <tr key={group.id} className="border-b border-slate-100 bg-white hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{group.name}</td>
                      <td className="px-4 py-3 text-center">{group.in}</td>
                      <td className="px-4 py-3 text-center">{group.out}</td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="icon" className="text-slate-400 hover:text-blue-600"><Edit2 size={16}/></Button>
                        <Button variant="ghost" size="icon" className="text-slate-400 hover:text-rose-600"><Trash2 size={16}/></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab: Check-in System */}
        {activeTab === 'checkin_sys' && (
          <div className="animate-in fade-in duration-300">
            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2"><QrCode className="text-emerald-500" /> จัดการระบบเช็คอิน</h2>
            <div className="space-y-6">
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
                <h3 className="font-bold text-slate-800 mb-2">พิกัดโรงเรียน (GPS / Geofence)</h3>
                <p className="text-sm text-slate-500 mb-4">อนุญาตให้บุคลากรหรือนักเรียนกดเช็คอินได้เฉพาะในรัศมีที่กำหนด</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                     <label className="block text-xs font-bold text-slate-700 mb-1">Latitude</label>
                     <Input placeholder="Latitude" defaultValue="13.7563" />
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-700 mb-1">Longitude</label>
                     <Input placeholder="Longitude" defaultValue="100.5018" />
                  </div>
                  <div>
                     <label className="block text-xs font-bold text-slate-700 mb-1">รัศมี (เมตร)</label>
                     <Input placeholder="รัศมี (เมตร)" defaultValue="500" />
                  </div>
                </div>
              </div>
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-slate-800 mb-1">การใช้งาน QR Code (นักเรียน)</h3>
                  <p className="text-sm text-slate-500">เปิดระบบสแกนบัตรนักเรียนผ่านแอปพลิเคชัน</p>
                </div>
                <div className="relative inline-block w-12 h-6 rounded-full bg-emerald-500 cursor-pointer">
                  <span className="absolute left-7 top-1 bg-white w-4 h-4 rounded-full transition-all"></span>
                </div>
              </div>
            </div>
            <Button onClick={saveSuccess} className="mt-6 bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"><Save size={18} className="mr-2"/> บันทึกตั้งค่า</Button>
          </div>
        )}

        {/* Tab: Positions */}
        {activeTab === 'positions' && (
          <div className="animate-in fade-in duration-300">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2"><Briefcase className="text-emerald-500" /> ตำแหน่งบุคลากร</h2>
              <Button onClick={handleAddPosition} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"><Plus size={16} className="mr-1"/> เพิ่มตำแหน่ง</Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {positions.map(pos => (
                <div key={pos.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center">
                  <span className="font-bold text-slate-700">{pos.name}</span>
                  <div>
                    <Button variant="ghost" size="icon" aria-label={`แก้ไข ${pos.name}`} onClick={() => void editPosition(pos)} className="text-slate-400 hover:text-blue-600 h-8 w-8"><Edit2 size={14}/></Button>
                    <Button variant="ghost" size="icon" aria-label={`ลบ ${pos.name}`} onClick={() => void deletePosition(pos)} className="text-slate-400 hover:text-rose-600 h-8 w-8"><Trash2 size={14}/></Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'prefixes' && (
          <div className="animate-in fade-in duration-300 space-y-8">
            <div>
              <h2 className="text-xl font-bold text-slate-800">กำหนดคำนำหน้าครูและนักเรียน</h2>
              <p className="mt-1 text-sm text-slate-500">รายการนี้ใช้ในแบบฟอร์มและเป็นข้อมูลอ้างอิงขณะนำเข้า Excel หากคำนำหน้าติดอยู่หน้าชื่อ ระบบจะแยกให้อัตโนมัติ</p>
            </div>
            {([
              { label: 'คำนำหน้าครู', prefixes: teacherPrefixes, setPrefixes: setTeacherPrefixes, value: newTeacherPrefix, setValue: setNewTeacherPrefix },
              { label: 'คำนำหน้านักเรียน', prefixes: studentPrefixes, setPrefixes: setStudentPrefixes, value: newStudentPrefix, setValue: setNewStudentPrefix }
            ]).map(group => (
              <section key={group.label} className="space-y-3">
                <h3 className="font-bold text-slate-800">{group.label}</h3>
                <div className="flex gap-2">
                  <Input
                    value={group.value}
                    onChange={event => group.setValue(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addPrefix(group.value, group.setValue, group.prefixes, group.setPrefixes);
                      }
                    }}
                    placeholder="เพิ่มคำนำหน้า เช่น นาย, นางสาว"
                  />
                  <Button type="button" onClick={() => addPrefix(group.value, group.setValue, group.prefixes, group.setPrefixes)}>
                    <Plus size={16} className="mr-1" />เพิ่ม
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {group.prefixes.map(prefix => (
                    <span key={prefix} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">
                      {prefix}
                      <button
                        type="button"
                        aria-label={`ลบคำนำหน้า ${prefix}`}
                        onClick={() => group.setPrefixes(current => current.filter(item => item !== prefix))}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              </section>
            ))}
            <Button type="button" onClick={() => void savePrefixes()}><Save size={16} className="mr-2" />บันทึกคำนำหน้า</Button>
          </div>
        )}

        {activeTab === 'leave_approvers' && (
          <div className="animate-in fade-in duration-300 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-800">กำหนดผู้พิจารณาการลาครู</h2>
              <p className="mt-1 text-sm text-slate-500">หัวหน้าฝ่ายบุคลากรเห็นชอบก่อน แล้วผู้อำนวยการจึงอนุมัติขั้นสุดท้าย</p>
            </div>
            <div>
              <label htmlFor="leave-endorser-search" className="block text-sm font-semibold text-slate-700">ผู้เห็นชอบ (หัวหน้าฝ่ายบุคลากร)</label>
              <Input
                id="leave-endorser-search"
                type="search"
                value={leaveEndorserSearch}
                onChange={event => setLeaveEndorserSearch(event.target.value)}
                placeholder="ค้นหาชื่อหรือรหัสบุคลากร"
                className="mt-1"
              />
              <select aria-label="เลือกบัญชีผู้เห็นชอบ" value={leaveApprovers.leaveEndorserId} onChange={event => { setLeaveApprovers(current => ({ ...current, leaveEndorserId: event.target.value })); setLeaveEndorserSearch(''); }} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3">
                <option value="">เลือกบัญชีผู้เห็นชอบ</option>{filterStaffAccounts(leaveEndorserSearch, leaveApprovers.leaveEndorserId).map(account => <option key={account.id} value={account.id}>{account.name} · {account.position || account.role}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="leave-approver-search" className="block text-sm font-semibold text-slate-700">ผู้อนุมัติ (ผู้อำนวยการ)</label>
              <Input
                id="leave-approver-search"
                type="search"
                value={leaveApproverSearch}
                onChange={event => setLeaveApproverSearch(event.target.value)}
                placeholder="ค้นหาชื่อหรือรหัสบุคลากร"
                className="mt-1"
              />
              <select aria-label="เลือกบัญชีผู้อนุมัติ" value={leaveApprovers.leaveApproverId} onChange={event => { setLeaveApprovers(current => ({ ...current, leaveApproverId: event.target.value })); setLeaveApproverSearch(''); }} className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3">
                <option value="">เลือกบัญชีผู้อนุมัติ</option>{filterStaffAccounts(leaveApproverSearch, leaveApprovers.leaveApproverId).map(account => <option key={account.id} value={account.id}>{account.name} · {account.position || account.role}</option>)}
              </select>
            </div>
            <Button type="button" onClick={() => void saveLeaveApprovers()}><Save size={16} className="mr-2" />บันทึกผู้พิจารณา</Button>
          </div>
        )}

        {activeTab === 'working_days' && (
          <div className="animate-in fade-in duration-300 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-800">กำหนดวันเรียน</h2>
              <p className="mt-1 text-sm text-slate-500">วันที่เลือกจะแสดงในตารางเรียนและตารางสอน</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {SCHOOL_DAYS.map(day => (
                <label key={day} className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold">
                  <input type="checkbox" checked={workingDays.includes(day)} onChange={event => setWorkingDays(current => SCHOOL_DAYS.filter(candidate => candidate === day ? event.target.checked : current.includes(candidate)))} />
                  {day}
                </label>
              ))}
            </div>
            <Button type="button" onClick={() => void saveWorkingDays()}><Save size={16} className="mr-2" />บันทึกวันเรียน</Button>
          </div>
        )}

        {/* Tab: Teacher Schedule */}
        {activeTab === 'teacher_schedule' && (
          <div className="animate-in fade-in duration-300">
            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2"><BookOpen className="text-emerald-500" /> ตารางสอนบุคลากร</h2>
            <div className="p-12 text-center bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
              <BookOpen size={48} className="mx-auto text-slate-300 mb-4" />
              <h3 className="text-lg font-bold text-slate-700 mb-2">กำหนดการสอนตามตำแหน่ง</h3>
              <p className="text-slate-500 text-sm max-w-md mx-auto mb-6">ผูกตารางสอนครูศาสนา และครูสามัญ ระบบจะดึงวิชาและคาบเรียนตามตำแหน่งที่ตั้งค่าไว้ให้อัตโนมัติ</p>
              <Button onClick={handleManageTeacherSchedule} className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md">เริ่มจัดการตารางสอน</Button>
            </div>
          </div>
        )}

        {/* Tab: Auto Schedule */}
        {activeTab === 'auto_schedule' && (
          <div className="animate-in fade-in duration-300">
            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2"><Building className="text-emerald-500" /> จัดตารางเรียนอัตโนมัติ</h2>
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-8 text-center">
              <h3 className="text-xl font-bold text-blue-800 mb-2">AI Auto-Scheduling Engine</h3>
              <p className="text-blue-600 mb-6">ระบบจะทำการประมวลผลจัดตารางเรียนให้กับทุกระดับชั้นอัตโนมัติ โดยอ้างอิงจากรายวิชา ครูผู้สอน (ศาสนา/สามัญ) และคาบว่าง เพื่อป้องกันการชนกันของตาราง</p>
              <Button onClick={() => {
                Swal.fire({
                  title: 'กำลังจัดตารางเรียน',
                  html: 'ระบบประมวลผลอัตโนมัติ AI กำลังทำงาน<br/>อาจใช้เวลาสักครู่...',
                  timer: 3000,
                  timerProgressBar: true,
                  didOpen: () => Swal.showLoading()
                }).then(() => {
                  Swal.fire({ icon: 'success', title: 'จัดตารางสำเร็จ', text: 'บันทึกตารางเรียนทั้งหมดเรียบร้อยแล้ว' });
                });
              }} className="bg-blue-600 hover:bg-blue-700 text-white shadow-md w-full md:w-auto">
                <Calendar size={18} className="mr-2" /> เริ่มประมวลผลจัดตาราง
              </Button>
            </div>
          </div>
        )}
          </div>
        ) : (
          <div className="animate-in fade-in duration-300">
            {activeTab === 'school_info' && <AdminManageSchoolInfo />}
            {activeTab === 'master_data' && <AdminManageMasterData />}
            {activeTab === 'edu_levels' && <AdminManageEducationLevels />}
            {activeTab === 'academic_years' && <AdminManageAcademicYears />}
            {activeTab === 'periods' && <AdminManagePeriods />}
            {activeTab === 'classrooms' && <AdminManageClasses />}
            {activeTab === 'roles' && <AdminRoleManagement />}
          </div>
        )}
      </div>
    </div>
  );
}
