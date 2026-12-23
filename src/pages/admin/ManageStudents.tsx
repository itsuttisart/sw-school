import React, { useState } from 'react';
import { GraduationCap, Search, Filter, Edit, Trash2, Plus, Upload, X, Save, FileText, PieChart, Download, BarChart2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import Swal from 'sweetalert2';
import { useSchoolData } from '@/lib/useSchoolData';
import { createManagedProfile, deleteManagedProfile, saveSchoolUser, updateManagedProfile, updateSchoolData } from '@/lib/schoolStore';
import { downloadSpreadsheetTemplate, spreadsheetFileToObjects } from '@/lib/spreadsheet';

const AVAILABLE_CLASSES = ['ทั้งหมด', 'ม.1/1', 'ม.1/2', 'ม.2/1', 'ม.2/2', 'ม.3/1', 'ม.4/1', 'ม.4/2', 'ม.5/1', 'ม.6/1'];

export function AdminManageStudents() {
  const [view, setView] = useState<'list' | 'form' | 'report'>('list');
  const { users, masterData } = useSchoolData();
  const availableClasses = Array.from(new Set([...AVAILABLE_CLASSES.filter(className => className !== 'ทั้งหมด'), ...users.filter(user => user.role === 'student').map(user => user.class).filter((value): value is string => Boolean(value))]));
  const classFilters = ['ทั้งหมด', ...availableClasses];
  const students = users.filter(user => user.role === 'student' && user.studentId).map(user => ({
    ...user,
    studentId: user.studentId!,
    class: user.class || 'ไม่ระบุ',
    phone: user.phone || '-',
    parentName: users.filter(parent => parent.role === 'parent' && user.parentIds?.includes(parent.id)).map(parent => parent.name).join(', ') || 'ยังไม่ผูก'
  }));
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState('ทั้งหมด');
  const [editingStudent, setEditingStudent] = useState<any>(null);

  const filteredStudents = students.filter(s => {
    const matchSearch = s.name.includes(searchTerm) || s.studentId.includes(searchTerm);
    const matchClass = filterClass === 'ทั้งหมด' || s.class === filterClass;
    return matchSearch && matchClass;
  });

  const handleAdd = () => {
    setEditingStudent(null);
    setView('form');
  };

  const handleEdit = (student: any) => {
    setEditingStudent(student);
    setView('form');
  };

  const handleSaveForm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const studentId = (form.elements.namedItem('studentId') as HTMLInputElement).value.trim();
    const firstName = (form.elements.namedItem('firstName') as HTMLInputElement).value.trim();
    const lastName = (form.elements.namedItem('lastName') as HTMLInputElement).value.trim();
    const className = (form.elements.namedItem('className') as HTMLSelectElement).value;
    const parentId = (form.elements.namedItem('parentId') as HTMLSelectElement).value;
    const phone = (form.elements.namedItem('phone') as HTMLInputElement).value.trim();
    const prefix = (form.elements.namedItem('prefix') as HTMLSelectElement).value;
    const status = (form.elements.namedItem('studentStatus') as HTMLSelectElement).value;
    const studentType = (form.elements.namedItem('studentType') as HTMLSelectElement).value;
    const normalizedId = editingStudent?.id;
    const normalizedName = `${prefix === 'กรุณาเลือก' ? '' : `${prefix} `}${firstName} ${lastName}`.trim();
    if (users.some(user => user.role === 'student' && user.studentId === studentId && user.id !== normalizedId)) {
      Swal.fire('รหัสนักเรียนซ้ำ', 'รหัสนักเรียนนี้ถูกใช้งานแล้ว', 'warning');
      return;
    }
    Swal.fire({
      title: 'บันทึกข้อมูล',
      text: 'ต้องการบันทึกข้อมูลนักเรียนใช่หรือไม่?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#10b981',
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก'
    }).then(async (result) => {
      if (result.isConfirmed) {
        const existing = users.find(user => user.id === normalizedId);
        const parentIds = parentId ? [parentId] : [];

        if (editingStudent && normalizedId) {
          try {
            await updateManagedProfile({ ...existing, id: normalizedId, role: 'student', name: normalizedName, studentId, class: className, phone, status, studentType, parentIds }, studentId);
          } catch (error) {
            Swal.fire('แก้ไขข้อมูลไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
            return;
          }
          saveSchoolUser({ ...existing, id: normalizedId, role: 'student', name: normalizedName, studentId, class: className, phone, status, studentType, parentIds });
          updateSchoolData(current => ({
            ...current,
            users: current.users.map(parent => parent.role === 'parent'
              ? { ...parent, childrenIds: [...(parent.childrenIds || []).filter(id => id !== normalizedId), ...(parentIds.includes(parent.id) ? [normalizedId] : [])] }
              : parent)
          }));
        } else {
          if (!studentId) {
            Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกรหัสนักเรียนสำหรับใช้เข้าสู่ระบบ', 'warning');
            return;
          }
          const passwordResult = await Swal.fire({
            title: 'ตั้งรหัสผ่านเริ่มต้น',
            input: 'password',
            inputPlaceholder: 'อย่างน้อย 6 ตัวอักษร',
            showCancelButton: true,
            confirmButtonText: 'สร้างบัญชี',
            cancelButtonText: 'ยกเลิก',
            confirmButtonColor: '#10b981'
          });
          if (!passwordResult.isConfirmed || String(passwordResult.value || '').length < 6) return;
          try {
            const id = await createManagedProfile({ role: 'student', name: normalizedName, studentId, class: className, phone, status, studentType, parentIds }, studentId, String(passwordResult.value));
            if (!id) throw new Error('ไม่สามารถรับ ID บัญชีใหม่ได้');
            saveSchoolUser({ id, role: 'student', name: normalizedName, studentId, class: className, phone, status, studentType, parentIds });
            updateSchoolData(current => ({
              ...current,
              users: current.users.map(parent => parent.role === 'parent'
                ? { ...parent, childrenIds: [...(parent.childrenIds || []).filter(childId => childId !== id), ...(parentIds.includes(parent.id) ? [id] : [])] }
                : parent)
            }));
          } catch (error) {
            Swal.fire('สร้างบัญชีไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
            return;
          }
        }
        Swal.fire('สำเร็จ!', 'บันทึกข้อมูลเรียบร้อยแล้ว', 'success');
        setView('list');
      }
    });
  };

  const handleImportExcel = () => {
    Swal.fire({
      title: 'นำเข้าข้อมูลนักเรียนจาก Excel หรือ CSV',
      html: `
        <div class="text-sm text-slate-500 mb-2">กรุณาเลือกไฟล์ .xlsx หรือ .csv</div>
       <div class="mb-4">
         <a id="download-student-template" href="#" class="text-xs text-blue-600 hover:underline flex items-center justify-center gap-1">
           <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
           ดาวน์โหลดไฟล์แม่แบบ (Template)
         </a>
       </div>
        <input type="file" id="excel-file" class="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100" accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel">
      `,
      showCancelButton: true,
      confirmButtonText: 'อัปโหลด',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#10b981',
      didOpen: () => {
        document.getElementById('download-student-template')?.addEventListener('click', event => {
          event.preventDefault();
          downloadSpreadsheetTemplate('แม่แบบข้อมูลนักเรียน.xlsx', ['student_id', 'name', 'class', 'phone', 'status', 'student_type', 'password']);
        });
      },
      preConfirm: () => {
        const fileInput = document.getElementById('excel-file') as HTMLInputElement;
        if (!fileInput.files || fileInput.files.length === 0) {
          Swal.showValidationMessage('กรุณาเลือกไฟล์');
        }
        return fileInput.files?.[0];
      }
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      const file = result.value as File;
      let rows: Record<string, string>[];
      try {
        rows = await spreadsheetFileToObjects(file);
      } catch (error) {
        Swal.fire('อ่านไฟล์ไม่สำเร็จ', error instanceof Error ? error.message : 'กรุณาตรวจสอบไฟล์แล้วลองใหม่', 'error');
        return;
      }
      let success = 0;
      let failed = 0;
      for (const row of rows) {
        const studentId = row.student_id || row.studentid || '';
        const name = row.name || '';
        if (!studentId || !name) { failed += 1; continue; }
        try {
          const id = await createManagedProfile({ role: 'student', name, studentId, class: row.class || row.class_name || undefined, phone: row.phone || undefined, status: row.status || 'กำลังศึกษา', studentType: row.student_type || undefined, parentIds: [] }, studentId, row.password || 'Password123!');
          if (id) { saveSchoolUser({ id, role: 'student', name, studentId, class: row.class || row.class_name || undefined, phone: row.phone || undefined, status: row.status || 'กำลังศึกษา', studentType: row.student_type || undefined, parentIds: [] }); success += 1; }
        } catch { failed += 1; }
      }
      Swal.fire('นำเข้าข้อมูลนักเรียน', `สำเร็จ ${success} รายการ · ไม่สำเร็จ ${failed} รายการ`, failed ? 'warning' : 'success');
    });
  };

  const handleDelete = async (id: string) => {
    Swal.fire({
      title: 'ลบข้อมูลนักเรียน?',
      text: "การดำเนินการนี้ไม่สามารถย้อนกลับได้",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'ลบข้อมูล'
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await deleteManagedProfile(String(id));
          Swal.fire('ลบสำเร็จ!', '', 'success');
        } catch (error) {
          Swal.fire('ลบข้อมูลไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
        }
      }
    });
  };

  
  if (view === 'report') {
    return (
      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 min-h-[70vh]">
        <div className="flex items-center justify-between mb-8 pb-6 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <BarChart2 className="text-blue-500" /> รายงานข้อมูลนักเรียน
            </h2>
            <p className="text-slate-500 text-sm mt-1">ดาวน์โหลดข้อมูลสถิติที่เกี่ยวข้องกับนักเรียน</p>
          </div>
          <Button variant="ghost" onClick={() => setView('list')} className="text-slate-400 hover:text-slate-600">
            <X size={20} /> กลับหน้ารายชื่อ
          </Button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 border border-slate-200 rounded-2xl bg-white hover:shadow-md transition-shadow flex items-start gap-4">
            <div className="p-3 rounded-xl bg-emerald-50">
              <PieChart size={24} className="text-emerald-500" />
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-slate-800">สรุปการมาเรียนประจำเดือน</h4>
              <p className="text-xs text-slate-500 mt-1 mb-3 leading-relaxed">ข้อมูลสถิติการเข้าเรียน สาย ขาด ของนักเรียนทั้งหมดแยกตามระดับชั้น</p>
              <div className="flex gap-2">
                <button className="text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors">
                  <Download size={14} /> PDF
                </button>
                <button className="text-xs font-bold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors">
                  <Download size={14} /> Excel
                </button>
              </div>
            </div>
          </div>
          
          <div className="p-5 border border-slate-200 rounded-2xl bg-white hover:shadow-md transition-shadow flex items-start gap-4">
            <div className="p-3 rounded-xl bg-blue-50">
              <FileText size={24} className="text-blue-500" />
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-slate-800">รายงานผลการเรียนเฉลี่ย (GPA)</h4>
              <p className="text-xs text-slate-500 mt-1 mb-3 leading-relaxed">สรุปเกรดเฉลี่ยรายห้อง และภาพรวมของสถานศึกษาประจำภาคเรียน</p>
              <div className="flex gap-2">
                <button className="text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors">
                  <Download size={14} /> PDF
                </button>
                <button className="text-xs font-bold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg flex items-center gap-1 transition-colors">
                  <Download size={14} /> Excel
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'form') {
    const nameParts = String(editingStudent?.name || '').trim().split(/\s+/);
    const knownPrefixes = ['ด.ช.', 'ด.ญ.', 'นาย', 'นางสาว', 'นาง'];
    const currentPrefix = knownPrefixes.includes(nameParts[0]) ? nameParts[0] : 'กรุณาเลือก';
    const currentFirstName = currentPrefix === 'กรุณาเลือก' ? nameParts[0] || '' : nameParts[1] || '';
    const currentLastName = currentPrefix === 'กรุณาเลือก' ? nameParts.slice(1).join(' ') : nameParts.slice(2).join(' ');
    const currentParentId = editingStudent?.parentIds?.[0] || users.find(user => user.role === 'parent' && user.childrenIds?.includes(editingStudent?.id))?.id || '';
    return (
      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
        <div className="flex justify-between items-center mb-8 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-2xl font-bold text-slate-800">
              {editingStudent ? 'แก้ไขข้อมูลนักเรียน' : 'เพิ่มข้อมูลนักเรียนใหม่'}
            </h2>
            <p className="text-slate-500 text-sm mt-1">กรอกข้อมูลส่วนบุคคลและข้อมูลพื้นฐานของนักเรียนอย่างละเอียด</p>
          </div>
          <Button variant="outline" onClick={() => setView('list')} className="text-slate-600">
            <X size={18} className="mr-2" /> ยกเลิก
          </Button>
        </div>

        <form onSubmit={handleSaveForm}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-4">
            
            {/* Left Column */}
            <div className="space-y-4">
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">รหัสนักเรียน</label>
                  <Input name="studentId" defaultValue={editingStudent?.studentId || ""} className="bg-slate-50" required />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">ประเภทนักเรียน</label>
                  <select name="studentType" defaultValue={editingStudent?.studentType || 'ไม่ระบุ'} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                    <option>ไม่ระบุ</option>
                    <option>ปกติ</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">ผู้ปกครอง</label>
                <select name="parentId" defaultValue={currentParentId} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                  <option value="">ยังไม่ผูกผู้ปกครอง</option>
                  {users.filter(user => user.role === 'parent').map(parent => <option key={parent.id} value={parent.id}>{parent.name} · {parent.phone || 'ไม่มีเบอร์โทร'}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">ประเภทพิเศษ/ทุน</label>
                <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                  <option>ไม่ระบุ</option>
                  <option>นักกีฬา</option>
                  <option>เรียนดี</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">รหัสบัตร</label>
                <Input className="bg-slate-50" />
              </div>

              <div className="flex gap-4">
                <div className="w-1/2">
                  <label className="block text-sm font-bold text-slate-700 mb-1">ระดับ</label>
                  <select defaultValue={editingStudent?.class?.startsWith('ม.4') || editingStudent?.class?.startsWith('ม.5') || editingStudent?.class?.startsWith('ม.6') ? 'มัธยมศึกษาตอนปลาย' : 'มัธยมศึกษาตอนต้น'} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                    <option value="มัธยมศึกษาตอนต้น">มัธยมศึกษาตอนต้น</option>
                    <option value="มัธยมศึกษาตอนปลาย">มัธยมศึกษาตอนปลาย</option>
                  </select>
                </div>
                <div className="w-1/2">
                  <label className="block text-sm font-bold text-slate-700 mb-1">กลุ่มเรียน</label>
                  <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                    <option>ไม่มีกลุ่ม</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">หลักสูตรรายบุคคล</label>
                <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                  <option>ไม่ระบุ</option>
                </select>
              </div>

              <div className="flex gap-4">
                <div className="w-1/3">
                  <label className="block text-sm font-bold text-slate-700 mb-1">คำนำหน้า</label>
                  <select name="prefix" defaultValue={currentPrefix} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                    <option value="กรุณาเลือก">กรุณาเลือก</option>
                    <option>ด.ช.</option>
                    <option>ด.ญ.</option>
                    <option>นาย</option>
                    <option>นางสาว</option>
                  </select>
                </div>
                <div className="w-2/3">
                  <label className="block text-sm font-bold text-slate-700 mb-1">ชื่อ</label>
                  <Input name="firstName" defaultValue={currentFirstName} className="bg-white" required />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">ชื่อเล่น</label>
                <Input className="bg-white" />
              </div>

              <div className="flex gap-4">
                <div className="w-1/3">
                  <label className="block text-sm font-bold text-slate-700 mb-1">คำนำหน้า (EN)</label>
                  <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                    <option>ไม่ระบุ</option>
                    <option>Mr.</option>
                    <option>Miss</option>
                  </select>
                </div>
                <div className="w-2/3">
                  <label className="block text-sm font-bold text-slate-700 mb-1">ชื่อ (EN)</label>
                  <Input className="bg-white" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">ชื่อเล่น (EN)</label>
                <Input className="bg-white" />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">เลขบัตรประชาชน</label>
                <Input className="bg-white" maxLength={13} />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">พาสปอร์ต</label>
                <Input className="bg-white" />
              </div>

              <div className="flex gap-4">
                <div className="w-1/2">
                  <label className="block text-sm font-bold text-slate-700 mb-1">วันออกบัตร</label>
                  <Input type="date" className="bg-white" />
                </div>
                <div className="w-1/2">
                  <label className="block text-sm font-bold text-slate-700 mb-1">สัญชาติ</label>
                  <Input className="bg-white" defaultValue="ไทย" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">ศาสนา</label>
                <Input className="bg-white" defaultValue="พุทธ" />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Facebook</label>
                <Input className="bg-white" />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">สถานะ</label>
                  <select name="studentStatus" defaultValue={editingStudent?.status || 'กำลังศึกษา'} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                  {masterData.studentStatuses.filter(item => item.active).map(item => <option key={item.id} value={item.name}>{item.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">วันที่ออกบัตรนักเรียน</label>
                <Input type="date" className="bg-white" />
              </div>

            </div>

            {/* Right Column */}
            <div className="space-y-4">
              
              <div className="mb-2">
                <label className="block text-sm font-bold text-slate-700 mb-2">การมาเรียน</label>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                    <input type="radio" name="commute" className="text-emerald-600 focus:ring-emerald-500" defaultChecked />
                    ไป - กลับ
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                    <input type="radio" name="commute" className="text-emerald-600 focus:ring-emerald-500" />
                    ประจำ
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">รหัสบัตรชั่วคราว</label>
                <Input className="bg-slate-50" />
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">ห้องเรียน</label>
                  <select name="className" defaultValue={editingStudent?.class || 'ม.1/1'} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                        <option>โปรดเลือก</option>
                          {availableClasses.map(className => <option key={className} value={className}>{className}</option>)}
                  </select>
                </div>
                <div className="w-1/3">
                  <label className="block text-sm font-bold text-slate-700 mb-1">เลขที่</label>
                  <Input type="number" className="bg-slate-50" />
                </div>
              </div>

              <div className="mb-2">
                <label className="block text-sm font-bold text-slate-700 mb-2">เพศ</label>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                    <input type="radio" name="gender" className="text-emerald-600 focus:ring-emerald-500" defaultChecked={editingStudent?.name?.includes('ด.ช.') || editingStudent?.name?.includes('นาย')} />
                    ชาย
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                    <input type="radio" name="gender" className="text-emerald-600 focus:ring-emerald-500" defaultChecked={editingStudent?.name?.includes('ด.ญ.') || editingStudent?.name?.includes('นาง')} />
                    หญิง
                  </label>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">นามสกุล</label>
                  <Input name="lastName" defaultValue={currentLastName} className="bg-white" required />
                </div>
                <div className="w-1/3">
                  <label className="block text-sm font-bold text-slate-700 mb-1">เป็นบุตรคนที่</label>
                  <Input type="number" className="bg-white" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">นามสกุล (EN)</label>
                <Input className="bg-white" />
              </div>

              <div className="flex gap-4 items-end">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">วัน/เดือน/ปี เกิด</label>
                  <Input type="date" className="bg-white" />
                </div>
                <div className="text-sm font-medium text-slate-500 mb-2">
                  อายุ 0 ปี 0 เดือน 0 วัน
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">เบอร์โทรศัพท์มือถือ</label>
                <Input name="phone" defaultValue={editingStudent?.phone || ""} className="bg-white" />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">วันหมดอายุ (บัตรประชาชน)</label>
                <Input type="date" className="bg-white" />
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">เชื้อชาติ</label>
                  <Input className="bg-white" defaultValue="ไทย" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">หมู่เลือด</label>
                  <select className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                    <option>ไม่ระบุ</option>
                    <option>A</option>
                    <option>B</option>
                    <option>AB</option>
                    <option>O</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Line ID</label>
                <Input className="bg-white" />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">วันหมดอายุ (บัตรนักเรียน)</label>
                <Input type="date" className="bg-white" />
              </div>

            </div>

          </div>
          
          <div className="mt-10 pt-6 border-t border-slate-100 flex justify-center gap-4">
            <Button type="submit" className="bg-rose-500 hover:bg-rose-600 min-w-30 shadow-md">
              <Save size={18} className="mr-2" /> บันทึก
            </Button>
            <Button type="button" variant="outline" onClick={() => setView('list')} className="min-w-30 text-slate-600 border-slate-300">
              ยกเลิก
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <GraduationCap className="text-emerald-500" /> จัดการข้อมูลนักเรียน
          </h2>
          <p className="text-slate-500 text-sm mt-1">เพิ่ม ลบ แก้ไข ข้อมูลนักเรียนทั้งหมดในสถานศึกษา</p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <Button variant="outline" onClick={() => setView('report')} className="flex-1 md:flex-none text-blue-600 border-blue-200 hover:bg-blue-50">
            <BarChart2 size={18} className="mr-2" /> รายงาน/สถิติ
          </Button>
          <Button variant="outline" onClick={handleImportExcel} className="flex-1 md:flex-none text-slate-600">
            <Upload size={18} className="mr-2" /> นำเข้า (Excel)
          </Button>
          <Button onClick={handleAdd} className="flex-1 md:flex-none shadow-md bg-emerald-600 hover:bg-emerald-700 text-white">
            <Plus size={18} className="mr-2" /> เพิ่มนักเรียน
          </Button>
        </div>
      </div>


      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <Input 
            placeholder="ค้นหารหัสนักเรียน, ชื่อ-นามสกุล..." 
            className="pl-10 bg-slate-50 border-slate-200"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2 min-w-50">
          <Filter className="text-slate-400" size={20} />
          <select 
            className="flex h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-700"
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
          >
            {classFilters.map(c => (
              <option key={c} value={c}>{c === 'ทั้งหมด' ? 'ทุกห้องเรียน' : `ห้อง ${c}`}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm text-left text-slate-600">
          <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-bold">รหัสนักเรียน</th>
              <th className="px-6 py-4 font-bold">ชื่อ-นามสกุล</th>
              <th className="px-6 py-4 font-bold">ชั้นเรียน</th>
              <th className="px-6 py-4 font-bold">เบอร์โทรศัพท์</th>
              <th className="px-6 py-4 font-bold">ผู้ปกครอง</th>
              <th className="px-6 py-4 font-bold text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {filteredStudents.map((s) => (
              <tr key={s.id} className="bg-white border-b border-slate-100 hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 font-medium text-slate-900">{s.studentId}</td>
                <td className="px-6 py-4">{s.name}</td>
                <td className="px-6 py-4">
                  <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded-md font-bold">{s.class}</span>
                </td>
                <td className="px-6 py-4 text-slate-500">{s.phone}</td>
                <td className="px-6 py-4 text-slate-500">{s.parentName}</td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Button onClick={() => handleEdit(s)} variant="ghost" size="icon" className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 h-8 w-8">
                      <Edit size={16} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(s.id)} className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 h-8 w-8">
                      <Trash2 size={16} />
                    </Button>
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
