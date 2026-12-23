import React, { useEffect, useState } from 'react';
import { GraduationCap, Search, Filter, Edit, Trash2, Plus, Upload, X, Save, FileText, PieChart, Download, BarChart2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import Swal from 'sweetalert2';
import { useSchoolData } from '@/lib/useSchoolData';
import { createManagedProfile, deleteManagedProfile, loadAdminSettings, saveSchoolUser, updateManagedProfile, updateSchoolData } from '@/lib/schoolStore';
import { normalizeThaiMobileNumber, spreadsheetFileToObjects } from '@/lib/spreadsheet';
import { downloadStudentImportTemplate } from '@/lib/studentTemplate';
import { DEFAULT_STUDENT_PREFIXES, getPersonPrefixes, resolvePersonName } from '@/lib/personPrefixes';

const AVAILABLE_CLASSES = ['ทั้งหมด', 'ม.1/1', 'ม.1/2', 'ม.2/1', 'ม.2/2', 'ม.3/1', 'ม.4/1', 'ม.4/2', 'ม.5/1', 'ม.6/1'];

const normalizeImportHeader = (value: string) => value.replace(/[*()]/g, '').replace(/\s+/g, '').toLowerCase();

function getStudentImportValue(row: Record<string, string>, ...headers: string[]) {
  const normalizedRow = Object.fromEntries(Object.entries(row).map(([key, value]) => [normalizeImportHeader(key), value.trim()]));
  for (const header of headers) {
    const value = normalizedRow[normalizeImportHeader(header)];
    if (value) return value;
  }
  return '';
}

function parseStudentBirthDate(value: string) {
  if (!value) return undefined;

  const yearFirst = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  const dayFirst = value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  const match = yearFirst || dayFirst;
  if (!match) throw new Error(`รูปแบบวันเกิดไม่ถูกต้อง: ${value}`);

  let year = Number(yearFirst ? match[1] : match[3]);
  const month = Number(match[2]);
  const day = Number(yearFirst ? match[3] : match[1]);
  if (year >= 2400) year -= 543;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
    throw new Error(`วันเกิดไม่ถูกต้อง: ${value}`);
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function AdminManageStudents() {
  const [view, setView] = useState<'list' | 'form' | 'report'>('list');
  const [studentPrefixes, setStudentPrefixes] = useState(DEFAULT_STUDENT_PREFIXES);
  const { users, masterData } = useSchoolData();
  const availableClasses = Array.from(new Set([
    ...AVAILABLE_CLASSES.filter(className => className !== 'ทั้งหมด'),
    ...users.filter(user => user.role === 'student').flatMap(user => [user.class, user.religionClass]).filter((value): value is string => Boolean(value))
  ]));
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

  useEffect(() => {
    void loadAdminSettings({ studentPrefixes: DEFAULT_STUDENT_PREFIXES })
      .then(settings => setStudentPrefixes(getPersonPrefixes(settings.studentPrefixes, DEFAULT_STUDENT_PREFIXES)));
  }, []);

  const filteredStudents = students.filter(s => {
    const matchSearch = s.name.includes(searchTerm) || s.studentId.includes(searchTerm);
    const matchClass = filterClass === 'ทั้งหมด' || s.class === filterClass || s.religionClass === filterClass;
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
    const formData = new FormData(form);
    const value = (field: string) => String(formData.get(field) || '').trim();
    const studentId = value('studentId');
    const firstName = value('firstName');
    const lastName = value('lastName');
    const prefix = value('prefix');
    const parentId = value('parentId');
    const parentIds = parentId ? [parentId] : [];
    const houseNo = value('houseNo');
    const moo = value('moo');
    const street = value('street');
    const subdistrict = value('subdistrict');
    const district = value('district');
    const province = value('province');
    const postalCode = value('postalCode');
    const normalizedId = editingStudent?.id;
    const normalizedName = `${prefix ? `${prefix} ` : ''}${firstName} ${lastName}`.trim();
    const studentData = {
      role: 'student' as const,
      name: normalizedName,
      studentId,
      firstName,
      lastName,
      prefix: prefix || undefined,
      birthDate: value('birthDate') || undefined,
      educationLevel: value('educationLevel') || undefined,
      classFullName: value('classFullName') || undefined,
      class: value('className') || undefined,
      religionClass: value('religionClass') || undefined,
      studentNumber: value('studentNumber') || undefined,
      phone: value('phone') || undefined,
      email: value('email') || undefined,
      nickname: value('nickname') || undefined,
      nationalId: value('nationalId') || undefined,
      nationality: value('nationality') || undefined,
      ethnicity: value('ethnicity') || undefined,
      religion: value('religion') || undefined,
      bloodType: value('bloodType') || undefined,
      status: value('studentStatus'),
      houseNo: houseNo || undefined,
      moo: moo || undefined,
      street: street || undefined,
      subdistrict: subdistrict || undefined,
      district: district || undefined,
      province: province || undefined,
      provinceCode: value('provinceCode') || undefined,
      postalCode: postalCode || undefined,
      address: [houseNo, moo && `หมู่ ${moo}`, street, subdistrict, district, province, postalCode].filter(Boolean).join(' ') || undefined,
      studentType: value('studentType') || undefined,
      parentIds
    };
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

        if (editingStudent && normalizedId) {
          try {
            await updateManagedProfile({ ...existing, ...studentData, id: normalizedId }, studentId);
          } catch (error) {
            Swal.fire('แก้ไขข้อมูลไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
            return;
          }
          saveSchoolUser({ ...existing, ...studentData, id: normalizedId });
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
            const id = await createManagedProfile(studentData, studentId, String(passwordResult.value));
            if (!id) throw new Error('ไม่สามารถรับ ID บัญชีใหม่ได้');
            saveSchoolUser({ ...studentData, id });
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
        <div class="text-sm text-slate-500 mb-2">กรุณาเลือกไฟล์แม่แบบนักเรียน .xlsx, .xls หรือ .csv</div>
       <div class="mb-4">
         <a id="download-student-template" href="#" class="text-xs text-blue-600 hover:underline flex items-center justify-center gap-1">
           <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
           ดาวน์โหลดไฟล์แม่แบบ (Template)
         </a>
       </div>
        <input type="file" id="excel-file" class="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100" accept=".csv,.xls,.xlsx, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel">
      `,
      showCancelButton: true,
      confirmButtonText: 'อัปโหลด',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#10b981',
      didOpen: () => {
        document.getElementById('download-student-template')?.addEventListener('click', event => {
          event.preventDefault();
          downloadStudentImportTemplate(studentPrefixes);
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
      if (rows.length === 0) {
        Swal.fire('ไม่พบข้อมูล', 'ไฟล์ไม่มีข้อมูลนักเรียนใต้แถวหัวตาราง', 'warning');
        return;
      }
      const prefixSettings = await loadAdminSettings({ studentPrefixes: DEFAULT_STUDENT_PREFIXES });
      const configuredPrefixes = getPersonPrefixes(prefixSettings.studentPrefixes, DEFAULT_STUDENT_PREFIXES);
      setStudentPrefixes(configuredPrefixes);

      let success = 0;
      let updated = 0;
      let duplicateRows = 0;
      let incompleteData = 0;
      let failedToCreate = 0;
      let firstDataError = '';
      let firstCreateError = '';
      const seenStudentIds = new Set<string>();
      for (const [rowIndex, row] of rows.entries()) {
        const studentId = getStudentImportValue(row, 'รหัสนักเรียน', 'student_id', 'studentid');
        const parsedName = resolvePersonName(
          getStudentImportValue(row, 'ชื่อ', 'first_name', 'firstname'),
          getStudentImportValue(row, 'คำนำหน้าชื่อ', 'prefix'),
          configuredPrefixes
        );
        const { prefix, firstName } = parsedName;
        const lastName = getStudentImportValue(row, 'นามสกุล', 'last_name', 'lastname');
        const educationLevel = getStudentImportValue(row, 'ระดับการศึกษา', 'education_level');
        const classFullName = getStudentImportValue(row, 'ชื่อห้องเรียน(ชื่อเต็ม)', 'class_full_name');
        const className = getStudentImportValue(row, 'ชื่อห้องเรียน(ชื่อย่อ)', 'class', 'class_name');
        const religionClass = getStudentImportValue(row, 'ชื่อห้องเรียนศาสนา', 'religion_class', 'religion_class_name');
        const status = getStudentImportValue(row, 'สถานะ', 'status');
        if (studentId && seenStudentIds.has(studentId)) {
          duplicateRows += 1;
          continue;
        }
        if (studentId) seenStudentIds.add(studentId);
        if (!studentId || !prefix || !firstName || !lastName || !educationLevel || !classFullName || !className || !status) {
          incompleteData += 1;
          if (!firstDataError) firstDataError = `แถวข้อมูล ${rowIndex + 1}: ขาดข้อมูลในคอลัมน์บังคับ`;
          continue;
        }
        let birthDate: string | undefined;
        try {
          birthDate = parseStudentBirthDate(getStudentImportValue(row, 'วว/ดด/พ.ศ. เกิด', 'birth_date'));
        } catch (error) {
          incompleteData += 1;
          if (!firstDataError) firstDataError = error instanceof Error ? error.message : 'รูปแบบวันเกิดไม่ถูกต้อง';
          continue;
        }

        const phone = normalizeThaiMobileNumber(getStudentImportValue(row, 'เบอร์โทร', 'phone'));
        const email = getStudentImportValue(row, 'e-Mail Address', 'email');
        const houseNo = getStudentImportValue(row, 'ที่อยู่บ้านเลขที่', 'house_no');
        const moo = getStudentImportValue(row, 'หมู่ที่', 'moo');
        const street = getStudentImportValue(row, 'ถนน', 'street');
        const subdistrict = getStudentImportValue(row, 'แขวง/ตำบล', 'subdistrict');
        const district = getStudentImportValue(row, 'เขต/อำเภอ', 'district');
        const province = getStudentImportValue(row, 'จังหวัด', 'province');
        const postalCode = getStudentImportValue(row, 'รหัสไปรษณีย์', 'postal_code');
        const name = `${prefix} ${firstName} ${lastName}`.trim();
        try {
          const user = {
            role: 'student' as const,
            name,
            studentId,
            prefix,
            firstName,
            lastName,
            birthDate,
            educationLevel,
            classFullName,
            class: className,
            religionClass: religionClass || undefined,
            studentNumber: getStudentImportValue(row, 'เลขที่', 'student_number') || undefined,
            phone: phone || undefined,
            email: email || undefined,
            nickname: getStudentImportValue(row, 'ชื่อเล่น', 'nickname') || undefined,
            nationalId: getStudentImportValue(row, 'เลขบัตรประชาชน', 'national_id') || undefined,
            nationality: getStudentImportValue(row, 'สัญชาติ', 'nationality') || undefined,
            ethnicity: getStudentImportValue(row, 'เชื้อชาติ', 'ethnicity') || undefined,
            religion: getStudentImportValue(row, 'ศาสนา', 'religion') || undefined,
            bloodType: getStudentImportValue(row, 'หมู่เลือด', 'blood_type') || undefined,
            status,
            houseNo: houseNo || undefined,
            moo: moo || undefined,
            street: street || undefined,
            subdistrict: subdistrict || undefined,
            district: district || undefined,
            province: province || undefined,
            provinceCode: getStudentImportValue(row, 'รหัสจังหวัด', 'province_code') || undefined,
            postalCode: postalCode || undefined,
            address: [houseNo, moo && `หมู่ ${moo}`, street, subdistrict, district, province, postalCode].filter(Boolean).join(' ') || undefined,
            parentIds: []
          };
          const existing = users.find(existingUser => existingUser.role === 'student' && existingUser.studentId === studentId);
          if (existing) {
            const updatedUser = { ...existing, ...user, id: existing.id, parentIds: existing.parentIds || [] };
            await updateManagedProfile(updatedUser, studentId);
            saveSchoolUser(updatedUser);
            updated += 1;
          } else {
            const id = await createManagedProfile(user, studentId, 'Password123!');
            if (!id) throw new Error('ไม่สามารถเชื่อมต่อ Supabase เพื่อสร้างบัญชีได้');
            saveSchoolUser({ ...user, id });
            success += 1;
          }
        } catch (error) {
          failedToCreate += 1;
          if (!firstCreateError) firstCreateError = error instanceof Error ? error.message : 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ';
        }
      }

      const failed = incompleteData + failedToCreate;
      const summary = [
        `สำเร็จ ${success} รายการ`,
        ...(updated ? [`อัปเดตบัญชีเดิม ${updated} รายการ`] : []),
        `ไม่สำเร็จ ${failed} รายการ`,
        ...(duplicateRows ? [`ข้ามรายการรหัสนักเรียนซ้ำในไฟล์ ${duplicateRows} รายการ`] : []),
        ...(incompleteData ? [`ข้อมูลไม่ครบตามคอลัมน์บังคับ: ${incompleteData} รายการ`] : []),
        ...(firstDataError ? [`รายละเอียดข้อมูล: ${firstDataError}`] : []),
        ...(failedToCreate ? [`สร้างบัญชีไม่สำเร็จ: ${failedToCreate} รายการ`, `รายละเอียด: ${firstCreateError}`] : [])
      ];
      Swal.fire({ title: 'นำเข้าข้อมูลนักเรียน', text: summary.join('\n'), icon: failed ? 'warning' : 'success' });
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
    const fullName = String(editingStudent?.firstName || editingStudent?.name || '').trim();
    const parsedName = resolvePersonName(fullName, editingStudent?.prefix || '', studentPrefixes);
    const nameParts = parsedName.firstName.split(/\s+/).filter(Boolean);
    const currentPrefix = parsedName.prefix;
    const currentFirstName = nameParts[0] || '';
    const currentLastName = editingStudent?.lastName || nameParts.slice(1).join(' ');
    const classLevel = String(editingStudent?.class || '').match(/^ม\.(\d+)/)?.[1];
    const currentEducationLevel = editingStudent?.educationLevel || (classLevel ? `มัธยมศึกษาปีที่ ${classLevel}` : '');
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
                  <label className="block text-sm font-bold text-slate-700 mb-1">ระดับการศึกษา</label>
                  <Input name="educationLevel" defaultValue={currentEducationLevel} className="bg-white" required={!editingStudent} />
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
                  <select name="prefix" defaultValue={currentPrefix} required={!editingStudent} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                    <option value="">กรุณาเลือก</option>
                    {Array.from(new Set([...studentPrefixes, ...(currentPrefix ? [currentPrefix] : [])])).map(prefix => <option key={prefix}>{prefix}</option>)}
                  </select>
                </div>
                <div className="w-2/3">
                  <label className="block text-sm font-bold text-slate-700 mb-1">ชื่อ</label>
                  <Input name="firstName" defaultValue={currentFirstName} className="bg-white" required />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">ชื่อเล่น</label>
                <Input name="nickname" defaultValue={editingStudent?.nickname || ''} className="bg-white" />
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
                <Input name="nationalId" defaultValue={editingStudent?.nationalId || ''} className="bg-white" maxLength={13} />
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
                  <Input name="nationality" defaultValue={editingStudent?.nationality || ''} className="bg-white" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">ศาสนา</label>
                <Input name="religion" defaultValue={editingStudent?.religion || ''} className="bg-white" />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Facebook</label>
                <Input className="bg-white" />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">สถานะ</label>
                  <select name="studentStatus" defaultValue={editingStudent?.status || 'กำลังศึกษา'} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                  {editingStudent?.status && !masterData.studentStatuses.some(item => item.name === editingStudent.status) && <option value={editingStudent.status}>{editingStudent.status}</option>}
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

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">ชื่อห้องเรียน (ชื่อเต็ม)</label>
                  <Input name="classFullName" defaultValue={editingStudent?.classFullName || editingStudent?.class || ''} className="bg-white" required={!editingStudent} />
                </div>
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-sm font-bold text-slate-700 mb-1">ชื่อห้องเรียน (ชื่อย่อ)</label>
                    <Input name="className" list="student-class-options" defaultValue={editingStudent?.class || ''} className="bg-white" required={!editingStudent} />
                    <datalist id="student-class-options">{availableClasses.map(className => <option key={className} value={className} />)}</datalist>
                  </div>
                  <div className="w-1/3">
                    <label className="block text-sm font-bold text-slate-700 mb-1">เลขที่</label>
                    <Input name="studentNumber" defaultValue={editingStudent?.studentNumber || ''} className="bg-slate-50" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">ห้องเรียนศาสนา</label>
                  <Input name="religionClass" list="religion-class-options" defaultValue={editingStudent?.religionClass || ''} className="bg-white" />
                  <datalist id="religion-class-options">{availableClasses.map(className => <option key={className} value={className} />)}</datalist>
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
                  <Input name="birthDate" type="date" defaultValue={editingStudent?.birthDate?.slice(0, 10) || ''} className="bg-white" />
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
                <label className="block text-sm font-bold text-slate-700 mb-1">อีเมล</label>
                <Input name="email" type="email" defaultValue={editingStudent?.email || ''} className="bg-white" />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">วันหมดอายุ (บัตรประชาชน)</label>
                <Input type="date" className="bg-white" />
              </div>

              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">เชื้อชาติ</label>
                  <Input name="ethnicity" defaultValue={editingStudent?.ethnicity || ''} className="bg-white" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-bold text-slate-700 mb-1">หมู่เลือด</label>
                  <select name="bloodType" defaultValue={editingStudent?.bloodType || ''} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                    <option value="">ไม่ระบุ</option><option>A</option><option>B</option><option>AB</option><option>O</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <h3 className="mb-3 font-bold text-slate-700">ที่อยู่ตามทะเบียน</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div><label className="mb-1 block text-sm font-bold text-slate-700">ที่อยู่บ้านเลขที่</label><Input name="houseNo" defaultValue={editingStudent?.houseNo || ''} className="bg-white" /></div>
                  <div><label className="mb-1 block text-sm font-bold text-slate-700">หมู่ที่</label><Input name="moo" defaultValue={editingStudent?.moo || ''} className="bg-white" /></div>
                  <div><label className="mb-1 block text-sm font-bold text-slate-700">ถนน</label><Input name="street" defaultValue={editingStudent?.street || ''} className="bg-white" /></div>
                  <div><label className="mb-1 block text-sm font-bold text-slate-700">แขวง/ตำบล</label><Input name="subdistrict" defaultValue={editingStudent?.subdistrict || ''} className="bg-white" /></div>
                  <div><label className="mb-1 block text-sm font-bold text-slate-700">เขต/อำเภอ</label><Input name="district" defaultValue={editingStudent?.district || ''} className="bg-white" /></div>
                  <div><label className="mb-1 block text-sm font-bold text-slate-700">จังหวัด</label><Input name="province" defaultValue={editingStudent?.province || ''} className="bg-white" /></div>
                  <div><label className="mb-1 block text-sm font-bold text-slate-700">รหัสจังหวัด</label><Input name="provinceCode" defaultValue={editingStudent?.provinceCode || ''} className="bg-white" /></div>
                  <div><label className="mb-1 block text-sm font-bold text-slate-700">รหัสไปรษณีย์</label><Input name="postalCode" defaultValue={editingStudent?.postalCode || ''} className="bg-white" /></div>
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
              <th className="px-6 py-4 font-bold">ห้องเรียน</th>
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
                  <div className="flex flex-col items-start gap-1">
                    <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">สามัญ: {s.class}</span>
                    <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">ศาสนา: {s.religionClass || '-'}</span>
                  </div>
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
