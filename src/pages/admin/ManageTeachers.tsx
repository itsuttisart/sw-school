import React, { useEffect, useState } from 'react';
import { Search, Plus, Edit, Trash2, Briefcase, Mail, Upload, Filter } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import Swal from 'sweetalert2';
import { useSchoolData } from '@/lib/useSchoolData';
import { createManagedProfile, deleteManagedProfile, loadAdminSettings, saveAdminSettings, saveSchoolUser, updateManagedProfile } from '@/lib/schoolStore';
import { normalizeThaiMobileNumber } from '@/lib/spreadsheet';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import { csvRowsToObjects } from '@/lib/csv';
import type { User } from '@/lib/types';
import { DEFAULT_TEACHER_PREFIXES, getPersonPrefixes, resolvePersonName } from '@/lib/personPrefixes';
import * as XLSX from 'xlsx';

const AVAILABLE_CLASSES = ['ทั้งหมด', 'ม.1/1', 'ม.1/2', 'ม.2/1', 'ม.2/2', 'ม.2/3', 'ม.3/1', 'ม.3/2', 'ม.4/1', 'ม.5/1', 'ม.6/1'];
const normalizeImportHeader = (value: unknown) => String(value ?? '').normalize('NFC').replace(/[\u00a0\u200b]/g, ' ').replace(/[*()]/g, '').replace(/[\s_-]+/g, '').toLowerCase();
function normalizeStaffPrefix(value: string) {
  const normalized = value.normalize('NFC').replace(/[\s.]/g, '').toLowerCase();
  if (['นส', 'นางสาว'].includes(normalized)) return 'นางสาว';
  return value.trim();
}

function getTeacherNameParts(teacher?: Partial<User> | null) {
  const fullName = String(teacher?.name || '').trim();
  const storedPrefix = String(teacher?.prefix || '').trim();
  const rawPrefix = storedPrefix || ['นางสาว', 'น.ส.', 'น.ส', 'นาง', 'นาย'].find(prefix => fullName.startsWith(`${prefix} `)) || '';
  const prefix = storedPrefix || normalizeStaffPrefix(rawPrefix);
  const unprefixedName = rawPrefix && fullName.startsWith(rawPrefix)
    ? fullName.slice(rawPrefix.length).trim()
    : fullName;
  const nameParts = unprefixedName.split(/\s+/).filter(Boolean);
  return {
    prefix,
    firstName: teacher?.firstName?.trim() || nameParts[0] || '',
    lastName: teacher?.lastName?.trim() || nameParts.slice(1).join(' ')
  };
}

function normalizeStaffBirthDate(value: string) {
  if (!value) return undefined;
  const yearFirst = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  const dayFirst = value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  const parts = yearFirst
    ? [Number(yearFirst[1]), Number(yearFirst[2]), Number(yearFirst[3])]
    : dayFirst
      ? [Number(dayFirst[3]), Number(dayFirst[2]), Number(dayFirst[1])]
      : null;
  if (!parts) throw new Error(`รูปแบบวันเกิดไม่ถูกต้อง: ${value}`);
  let [year, month, day] = parts;
  if (year >= 2400) year -= 543;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) {
    throw new Error(`วันเกิดไม่ถูกต้อง: ${value}`);
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function AdminManageTeachers() {
  const { users, masterData } = useSchoolData();
  const [teacherRoles, setTeacherRoles] = useState<Array<{ id: string; name: string }>>([]);
  const [positions, setPositions] = useState<Array<{ id: number; name: string }>>([]);
  const [teacherPrefixes, setTeacherPrefixes] = useState(DEFAULT_TEACHER_PREFIXES);
  const teachers = users.filter(user => user.role === 'teacher')
    .map(user => ({ ...user, teacherId: user.teacherId || user.id, department: user.department || 'ไม่ระบุกลุ่มสาระ', advisoryClass: user.advisoryClass || 'ไม่มี', phone: user.phone || '-', email: user.email || '-' }))
    .sort((left, right) => left.teacherId.localeCompare(right.teacherId, undefined, { numeric: true, sensitivity: 'base' }));
  const classFilters = ['ทั้งหมด', ...Array.from(new Set([...AVAILABLE_CLASSES.filter(className => className !== 'ทั้งหมด'), ...users.filter(user => user.role === 'student').map(user => user.class).filter((value): value is string => Boolean(value))]))];
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClass, setFilterClass] = useState('ทั้งหมด');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<any>(null);
  const editingNameParts = getTeacherNameParts(editingTeacher);

  useEffect(() => {
    const loadOptions = async () => {
      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.from('custom_roles').select('id,name').eq('category', 'teacher').eq('active', true).order('name');
        if (error) {
          Swal.fire('โหลดบทบาทครูไม่สำเร็จ', error.message, 'error');
        } else {
          setTeacherRoles(data || []);
        }
      }
      const settings = await loadAdminSettings<{
        positions: Array<{ id: number; name: string }>;
        teacherPrefixes: string[];
      }>({
        positions: [{ id: 1, name: 'ครูสอนศาสนา' }, { id: 2, name: 'ครูสอนสามัญ' }],
        teacherPrefixes: DEFAULT_TEACHER_PREFIXES,
      });
      setPositions(settings.positions);
      setTeacherPrefixes(getPersonPrefixes(settings.teacherPrefixes, DEFAULT_TEACHER_PREFIXES));
    };
    void loadOptions().catch(error => Swal.fire('โหลดข้อมูลครูไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อมต่อระบบได้', 'error'));
  }, []);

  const filteredTeachers = teachers.filter(t => {
    const query = searchTerm.trim().toLocaleLowerCase();
    const matchesSearch = !query || [t.name, t.department, t.teacherId, t.position, t.advisoryClass, t.phone, t.email]
      .some(value => String(value || '').toLocaleLowerCase().includes(query));
    const matchesClass = filterClass === 'ทั้งหมด' || t.advisoryClass === filterClass;
    return matchesSearch && matchesClass;
  });

  const handleAdd = () => {
    setEditingTeacher(null);
    setIsModalOpen(true);
  };

  const handleEdit = (t: any) => {
    setEditingTeacher(t);
    setIsModalOpen(true);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    
    const prefix = (form.elements.namedItem('t-prefix') as HTMLSelectElement)?.value || '';
    const firstName = (form.elements.namedItem('t-firstname') as HTMLInputElement).value.trim();
    const lastName = (form.elements.namedItem('t-lastname') as HTMLInputElement).value.trim();
    const newName = `${prefix ? `${prefix} ` : ''}${firstName} ${lastName}`.trim();
    const newPhone = (form.elements.namedItem('t-phone') as HTMLInputElement).value;
    const newId = (form.elements.namedItem('t-ref') as HTMLInputElement).value.trim() || editingTeacher?.teacherId || `T${Date.now()}`;
    const newEmail = (form.elements.namedItem('t-email') as HTMLInputElement).value || '-';
    // Mapped fields for simple table display based on the UI
    // department is not in the form explicitly, we can use "บทบาท" or just keep default
    const customRoleId = (form.elements.namedItem('t-role') as HTMLSelectElement).value;
    const roleName = teacherRoles.find(role => role.id === customRoleId)?.name || '';
    const position = (form.elements.namedItem('t-position') as HTMLSelectElement)?.value || '';
    const status = (form.elements.namedItem('t-status') as HTMLSelectElement).value;
    const extra = {
      customRoleId,
      prefix,
      firstName,
      lastName,
      nameEn: (form.elements.namedItem('t-firstname_en') as HTMLInputElement)?.value.trim(),
      lastNameEn: (form.elements.namedItem('t-lastname_en') as HTMLInputElement)?.value.trim(),
      nationalId: (form.elements.namedItem('t-idcard') as HTMLInputElement)?.value.trim(),
      birthDate: (form.elements.namedItem('t-birthdate') as HTMLInputElement)?.value.trim(),
      houseNo: (form.elements.namedItem('t-houseno') as HTMLInputElement)?.value.trim(),
      moo: (form.elements.namedItem('t-moo') as HTMLInputElement)?.value.trim(),
      soi: (form.elements.namedItem('t-soi') as HTMLInputElement)?.value.trim(),
      street: (form.elements.namedItem('t-street') as HTMLInputElement)?.value.trim(),
      subdistrict: (form.elements.namedItem('t-subdistrict') as HTMLInputElement)?.value.trim(),
      district: (form.elements.namedItem('t-district') as HTMLInputElement)?.value.trim(),
      province: (form.elements.namedItem('t-province') as HTMLSelectElement)?.value,
      postalCode: (form.elements.namedItem('t-zipcode') as HTMLInputElement)?.value.trim(),
      cardId: (form.elements.namedItem('t-cardid') as HTMLInputElement)?.value.trim(),
      referenceId: newId,
      showMobilePhone: false,
      showEmail: false,
    };
    if (!customRoleId || !roleName || !position) {
      Swal.fire('ข้อมูลไม่ครบ', 'กรุณาเลือกบทบาทและตำแหน่งที่ผู้ดูแลระบบกำหนดไว้', 'warning');
      return;
    }

    if (editingTeacher) {
      try {
        await updateManagedProfile({ ...editingTeacher, ...extra, name: newName, phone: newPhone, teacherId: newId, email: newEmail, department: roleName, position, status }, newPhone);
        saveSchoolUser({ ...editingTeacher, ...extra, name: newName, phone: newPhone, teacherId: newId, email: newEmail, department: roleName, position, status });
        Swal.fire('สำเร็จ', 'แก้ไขข้อมูลครูเรียบร้อยแล้ว', 'success');
      } catch (error) {
        Swal.fire('แก้ไขข้อมูลไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
        return;
      }
    } else {
      if (!newPhone) {
        Swal.fire('ข้อมูลไม่ครบ', 'กรุณากรอกเบอร์โทรสำหรับใช้เข้าสู่ระบบ', 'warning');
        return;
      }
      const passwordResult = await Swal.fire({
        title: 'ตั้งรหัสผ่านเริ่มต้น',
        input: 'password',
        inputPlaceholder: 'อย่างน้อย 6 ตัวอักษร',
        inputAttributes: { autocapitalize: 'off', autocorrect: 'off' },
        showCancelButton: true,
        confirmButtonText: 'สร้างบัญชี',
        cancelButtonText: 'ยกเลิก',
        confirmButtonColor: '#10b981'
      });
      if (!passwordResult.isConfirmed || String(passwordResult.value || '').length < 6) return;
      try {
        const id = await createManagedProfile({ role: 'teacher', ...extra, name: newName, phone: newPhone, teacherId: newId, email: newEmail, department: roleName, position, advisoryClass: 'ไม่มี', status }, newPhone, String(passwordResult.value));
        if (!id) throw new Error('ไม่สามารถรับ ID บัญชีใหม่ได้');
        saveSchoolUser({ id, role: 'teacher', ...extra, name: newName, phone: newPhone, teacherId: newId, email: newEmail, department: roleName, position, advisoryClass: 'ไม่มี', status });
        Swal.fire('สำเร็จ', 'เพิ่มข้อมูลครูและบัญชีเข้าสู่ระบบเรียบร้อยแล้ว', 'success');
      } catch (error) {
        Swal.fire('สร้างบัญชีไม่สำเร็จ', error instanceof Error ? error.message : 'ไม่สามารถเชื่อม Supabase ได้', 'error');
        return;
      }
    }
    setIsModalOpen(false);
  };

  const handleImportExcel = () => {
    Swal.fire({
      title: 'นำเข้าข้อมูลครูจาก Excel',
      html: `
        <div class="text-sm text-slate-500 mb-2">กรุณาเลือกไฟล์ .xlsx หรือ .csv</div>
       <div class="mb-4">
         <a id="download-personnel-template" href="#" class="text-xs text-blue-600 hover:underline flex items-center justify-center gap-1">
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
        document.getElementById('download-personnel-template')?.addEventListener('click', event => {
          event.preventDefault();
          const headers = ['*คำนำหน้าชื่อ','*ชื่อ','*นามสกุล','คำหน้าชื่อ(EN)','ชื่อ(EN)','นามสกุลชื่อ(EN)','*ตำแหน่ง','*เบอร์โทรศัพท์มือถือ','E-Mail','*บทบาท','เลขบัตรประชาชน','วัน/เดือน/ปี เกิด','ที่อยู่บ้านเลขที่','หมู่ที่','ซอย','ถนน','แขวง/ตำบล','เขต/อำเภอ','จังหวัด','รหัสจังหวัด','รหัสไปรษณีย์','สถานะ','รหัสบัตร','รหัสอ้างอิง'];
          const title = ['ข้อมูลบุคลากรส่วนที่ 1','','','','','','','','','','ข้อมูลบุคลากรส่วนที่ 2','','','','','','','','','','','','',''];
          const sheet = XLSX.utils.aoa_to_sheet([title, headers]);
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, sheet, 'Sheet1');
          XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['index', 'Title'], ...teacherPrefixes.map((prefix, index) => [index, prefix])]), 'Title');
          XLSX.writeFile(workbook, 'นำเข้าข้อมูลบุคลากร.xlsx');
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
      let rows: Record<string, unknown>[] = [];
      let firstDataRow = 2;
      try {
        if (/\.(xlsx|xls)$/i.test(file.name)) {
          const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const sheet = firstSheetName ? workbook.Sheets[firstSheetName] : undefined;
          if (!sheet) throw new Error('ไม่พบแผ่นงานในไฟล์ Excel');

          const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
          const requiredHeaders = ['ชื่อ', 'นามสกุล', 'เบอร์โทรศัพท์มือถือ'].map(normalizeImportHeader);
          const headerRowIndex = sheetRows.slice(0, 10).findIndex(row => {
            const headers = row.map(normalizeImportHeader);
            return requiredHeaders.every(header => headers.includes(header));
          });
          if (headerRowIndex < 0) {
            throw new Error('ไม่พบหัวตารางที่ต้องมี: ชื่อ, นามสกุล และ เบอร์โทรศัพท์มือถือ');
          }

          firstDataRow = headerRowIndex + 2;
          rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { range: headerRowIndex, defval: '', raw: true, blankrows: false });

          // แปลงวันเกิดที่เป็นเซลล์วันที่ (ตัวเลขของ Excel) โดยตรง เพื่อไม่ให้รูปแบบหรือเขตเวลาทำให้วันผิด
          const date1904 = Boolean(workbook.Workbook?.WBProps?.date1904);
          for (const row of rows) {
            for (const [key, value] of Object.entries(row)) {
              if (normalizeImportHeader(key) !== normalizeImportHeader('วัน/เดือน/ปี เกิด') || typeof value !== 'number') continue;
              const date = XLSX.SSF.parse_date_code(value, { date1904 });
              if (date) row[key] = `${date.y}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}`;
            }
          }
        } else if (/\.csv$/i.test(file.name)) {
          rows = csvRowsToObjects(await file.text()) as unknown as Record<string, unknown>[];
        } else {
          throw new Error('รองรับเฉพาะไฟล์ .xlsx, .xls หรือ .csv');
        }
        if (rows.length === 0) throw new Error('ไม่พบข้อมูลใต้แถวหัวตาราง');
      } catch (error) {
        Swal.fire('อ่านไฟล์ไม่สำเร็จ', error instanceof Error ? error.message : 'กรุณาตรวจสอบไฟล์แล้วลองใหม่', 'error');
        return;
      }
      const prefixSettings = await loadAdminSettings({ teacherPrefixes: DEFAULT_TEACHER_PREFIXES });
      const configuredPrefixes = getPersonPrefixes(prefixSettings.teacherPrefixes, DEFAULT_TEACHER_PREFIXES);
      setTeacherPrefixes(configuredPrefixes);

      const passwordResult = await Swal.fire({
        title: 'รหัสผ่านเริ่มต้นสำหรับผู้ที่นำเข้า',
        input: 'password',
        inputValue: 'Password123!',
        inputPlaceholder: 'อย่างน้อย 6 ตัวอักษร',
        showCancelButton: true,
        confirmButtonText: 'เริ่มนำเข้า',
        confirmButtonColor: '#10b981'
      });
      if (!passwordResult.isConfirmed || String(passwordResult.value || '').length < 6) return;

      const clean = (value: unknown) => {
        return String(value ?? '').replace(/\u00a0/g, ' ').trim();
      };
      const get = (row: Record<string, unknown>, ...keys: string[]) => {
        const keyMap = Object.keys(row).reduce<Record<string, string>>((map, key) => {
          map[normalizeImportHeader(key)] = key;
          return map;
        }, {});
        for (const key of keys) {
          const normalized = normalizeImportHeader(key);
          if (keyMap[normalized]) return clean(row[keyMap[normalized]]);
        }
        return '';
      };

      // ตรวจหาบทบาท/ตำแหน่งในไฟล์ที่ยังไม่มีในระบบ แล้วให้ผู้ดูแลยืนยันก่อนสร้าง
      let availableRoles = teacherRoles;
      let availablePositions = positions;
      const findMissing = (column: string, existing: Array<{ name: string }>) => {
        const missing = new Map<string, string>();
        for (const row of rows) {
          const value = get(row, column);
          const key = normalizeImportHeader(value);
          if (key && !existing.some(item => normalizeImportHeader(item.name) === key)) missing.set(key, value);
        }
        return Array.from(missing.values());
      };
      const missingRoles = findMissing('บทบาท', availableRoles);
      const missingPositions = findMissing('ตำแหน่ง', availablePositions);
      if (isSupabaseConfigured && supabase && (missingRoles.length || missingPositions.length)) {
        const confirmation = await Swal.fire({
          title: 'พบบทบาท/ตำแหน่งใหม่',
          text: [
            missingRoles.length ? `บทบาท: ${missingRoles.join(', ')}` : '',
            missingPositions.length ? `ตำแหน่ง: ${missingPositions.join(', ')}` : '',
            'ต้องการเพิ่มเข้าระบบแล้วนำเข้าต่อหรือไม่ (บทบาทใหม่ต้องกำหนดสิทธิ์เมนูภายหลัง)',
          ].filter(Boolean).join(' | '),
          icon: 'question',
          showCancelButton: true,
          confirmButtonText: 'เพิ่มและนำเข้า',
          cancelButtonText: 'ยกเลิก',
          confirmButtonColor: '#10b981'
        });
        if (!confirmation.isConfirmed) return;
        try {
          if (missingRoles.length) {
            const { data, error } = await supabase.from('custom_roles')
              .insert(missingRoles.map(roleName => ({ name: roleName, category: 'teacher' })))
              .select('id,name');
            if (error) throw error;
            availableRoles = [...availableRoles, ...(data || [])];
            setTeacherRoles(availableRoles);
          }
          if (missingPositions.length) {
            // อ่านค่าล่าสุดก่อนบันทึก เพื่อไม่ให้เขียนทับการตั้งค่าอื่น
            const { data, error } = await supabase.from('school_settings').select('admin_settings').eq('id', 1).maybeSingle();
            if (error) throw error;
            const settings = (data?.admin_settings || {}) as Record<string, unknown>;
            const saved = (settings.positions as typeof positions | undefined) || availablePositions;
            const added = missingPositions
              .filter(positionName => !saved.some(item => normalizeImportHeader(item.name) === normalizeImportHeader(positionName)))
              .map((positionName, index) => ({ id: Date.now() + index, name: positionName }));
            availablePositions = [...saved, ...added];
            await saveAdminSettings({ ...settings, positions: availablePositions });
            setPositions(availablePositions);
          }
        } catch (error) {
          const message = (error as { message?: string })?.message || 'ไม่สามารถบันทึกได้';
          Swal.fire('เพิ่มบทบาท/ตำแหน่งไม่สำเร็จ', message, 'error');
          return;
        }
      }

      let success = 0;
      let updated = 0;
      let duplicateRows = 0;
      let incompleteData = 0;
      let failedToCreate = 0;
      let completed = 0;
      const failedRows: string[] = [];
      const skippedRows: string[] = [];
      const seenPhones = new Set<string>();
      const seenTeacherIds = new Set<string>();
      const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character] || character);
      const updateProgress = () => {
        const percentage = Math.round((completed / rows.length) * 100);
        const popup = Swal.getPopup();
        const label = popup?.querySelector<HTMLElement>('[data-import-progress-label]');
        const bar = popup?.querySelector<HTMLElement>('[data-import-progress-bar]');
        const progress = popup?.querySelector<HTMLElement>('[data-import-progress]');
        if (label) label.textContent = `ประมวลผล ${completed} จาก ${rows.length} รายการ`;
        if (bar) bar.style.width = `${percentage}%`;
        if (progress) progress.setAttribute('aria-valuenow', String(percentage));
        const percentageLabel = popup?.querySelector<HTMLElement>('[data-import-progress-percent]');
        if (percentageLabel) percentageLabel.textContent = `${percentage}%`;
      };
      Swal.fire({
        title: 'กำลังนำเข้าข้อมูลบุคลากร',
        html: `
          <div style="text-align:left">
            <div style="display:flex;justify-content:space-between;margin-bottom:8px">
              <span data-import-progress-label>ประมวลผล 0 จาก ${rows.length} รายการ</span>
              <strong data-import-progress-percent>0%</strong>
            </div>
            <div data-import-progress role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" style="height:10px;overflow:hidden;border-radius:9999px;background:#e2e8f0">
              <div data-import-progress-bar style="height:100%;width:0%;background:#059669;transition:width 150ms ease"></div>
            </div>
          </div>
        `,
        allowOutsideClick: false,
        allowEscapeKey: false,
        showConfirmButton: false,
        didOpen: () => Swal.showLoading()
      });

      for (const [rowIndex, row] of rows.entries()) {
        const sheetRowIndex = (row as { __rowNum__?: number }).__rowNum__;
        const rowNumber = sheetRowIndex === undefined ? firstDataRow + rowIndex : sheetRowIndex + 1;
        try {
          if (Object.values(row).every(value => !clean(value))) continue;
          const parsedName = resolvePersonName(get(row, 'ชื่อ'), get(row, 'คำนำหน้าชื่อ'), configuredPrefixes);
          const { prefix, firstName } = parsedName;
          const lastName = get(row, 'นามสกุล');
          const phone = normalizeThaiMobileNumber(get(row, 'เบอร์โทรศัพท์มือถือ'));
          const position = get(row, 'ตำแหน่ง');
          const roleName = get(row, 'บทบาท');
          const name = `${prefix ? `${prefix} ` : ''}${firstName} ${lastName}`.trim();
          if (!prefix || !firstName || !lastName || !phone) {
            incompleteData += 1;
            failedRows.push(`แถว ${rowNumber}: ข้อมูลบังคับไม่ครบ (คำนำหน้าชื่อ, ชื่อ, นามสกุล หรือเบอร์โทรศัพท์มือถือ)`);
            continue;
          }
          const teacherId = get(row, 'รหัสอ้างอิง');
          if (seenPhones.has(phone) || (teacherId && seenTeacherIds.has(teacherId))) {
            duplicateRows += 1;
            skippedRows.push(`แถว ${rowNumber}: เบอร์โทรหรือรหัสอ้างอิงซ้ำในไฟล์`);
            continue;
          }
          seenPhones.add(phone);
          if (teacherId) seenTeacherIds.add(teacherId);
          const role = availableRoles.find(item => normalizeImportHeader(item.name) === normalizeImportHeader(roleName));
          const configuredPosition = availablePositions.find(item => normalizeImportHeader(item.name) === normalizeImportHeader(position));
          if (!role || !configuredPosition) {
            failedToCreate += 1;
            const missing = [
              !role && `บทบาท "${roleName}"`,
              !configuredPosition && `ตำแหน่ง "${position}"`
            ].filter(Boolean).join(' และ ');
            failedRows.push(`แถว ${rowNumber}: ไม่พบ${missing}ในระบบ กรุณาเพิ่มค่าดังกล่าวในการตั้งค่าก่อนนำเข้า`);
            continue;
          }

          const birthDate = normalizeStaffBirthDate(get(row, 'วัน/เดือน/ปี เกิด'));
          const user: Parameters<typeof createManagedProfile>[0] & Record<string, unknown> = {
            role: 'teacher', customRoleId: role.id, name, phone, teacherId: teacherId || undefined, email: get(row, 'E-Mail') || undefined,
            firstName, lastName,
            department: role.name, position: configuredPosition.name, showMobilePhone: false, showEmail: false,
            prefix, nameEn: get(row, 'ชื่อ(EN)'), lastNameEn: get(row, 'นามสกุลชื่อ(EN)'),
            nationalId: get(row, 'เลขบัตรประชาชน'), birthDate,
            houseNo: get(row, 'ที่อยู่บ้านเลขที่'), moo: get(row, 'หมู่ที่'), soi: get(row, 'ซอย'), street: get(row, 'ถนน'),
            subdistrict: get(row, 'แขวง/ตำบล'), district: get(row, 'เขต/อำเภอ'), province: get(row, 'จังหวัด'), postalCode: get(row, 'รหัสไปรษณีย์'),
            cardId: get(row, 'รหัสบัตร'), referenceId: teacherId,
            status: get(row, 'สถานะ') || 'ปฏิบัติงานปกติ', advisoryClass: 'ไม่มี'
          };
          const existing = users.find(existingUser => existingUser.role === 'teacher' && (
            (teacherId && existingUser.teacherId === teacherId)
            || normalizeThaiMobileNumber(existingUser.phone || '') === phone
          ));
          if (existing) {
            await updateManagedProfile({ ...existing, ...user, id: existing.id }, phone);
            saveSchoolUser({ ...existing, ...user, id: existing.id });
            updated += 1;
          } else {
            const id = await createManagedProfile(user, phone, String(passwordResult.value));
            if (!id) throw new Error('ระบบไม่สามารถสร้างบัญชีได้ กรุณาตรวจสอบการเชื่อมต่อ Supabase');
            saveSchoolUser({ ...user, id });
            success += 1;
          }
        } catch (error) {
          failedToCreate += 1;
          failedRows.push(`แถว ${rowNumber}: ${error instanceof Error ? error.message : 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ'}`);
        } finally {
          completed += 1;
          updateProgress();
          if (completed % 10 === 0 || completed === rows.length) {
            await new Promise<void>(resolve => window.setTimeout(resolve, 0));
          }
        }
      }
      Swal.close();
      const failed = incompleteData + failedToCreate;
      const summary = `<div style="text-align:left">
        <p>สำเร็จ ${success} รายการ${updated ? ` · อัปเดตบัญชีเดิม ${updated} รายการ` : ''}</p>
        <p>ไม่สำเร็จ ${failed} รายการ${duplicateRows ? ` · ข้ามรายการซ้ำในไฟล์ ${duplicateRows} รายการ` : ''}</p>
        ${failedRows.length ? `<details open style="margin-top:12px"><summary>รายละเอียดแถวที่ไม่ผ่าน (${failedRows.length})</summary><pre style="max-height:260px;overflow:auto;white-space:pre-wrap;text-align:left;font-size:12px">${escapeHtml(failedRows.join('\n'))}</pre></details>` : ''}
        ${skippedRows.length ? `<details style="margin-top:8px"><summary>รายการที่ข้าม (${skippedRows.length})</summary><pre style="max-height:180px;overflow:auto;white-space:pre-wrap;text-align:left;font-size:12px">${escapeHtml(skippedRows.join('\n'))}</pre></details>` : ''}
      </div>`;
      Swal.fire({
        title: 'นำเข้าข้อมูลครู',
        html: summary,
        icon: failed ? 'warning' : 'success'
      });
    });
  };

  const handleDelete = async (id: string) => {
    Swal.fire({
      title: 'ลบข้อมูลครู?',
      text: "คุณต้องการลบข้อมูลบุคลากรท่านนี้ใช่หรือไม่",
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

  return (
    <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Briefcase className="text-emerald-500" /> จัดการข้อมูลครูและบุคลากร
          </h2>
          <p className="text-slate-500 text-sm mt-1">บริหารจัดการข้อมูลบุคลากรครู กลุ่มสาระ และข้อมูลการติดต่อ</p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <Button variant="outline" onClick={handleImportExcel} className="flex-1 md:flex-none text-slate-600">
            <Upload size={18} className="mr-2" /> นำเข้า (Excel)
          </Button>
          <Button onClick={handleAdd} className="flex-1 md:flex-none shadow-md">
            <Plus size={18} className="mr-2" /> เพิ่มข้อมูลครู
          </Button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <Input 
            placeholder="ค้นหาชื่อบุคลากรหรือรหัสครู..."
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
              <option key={c} value={c}>{c === 'ทั้งหมด' ? 'ชั้นที่ปรึกษา (ทั้งหมด)' : `ครูที่ปรึกษา ${c}`}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm text-left text-slate-600">
          <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-bold">รหัสครู</th>
              <th className="px-6 py-4 font-bold">ชื่อ-นามสกุล</th>
              <th className="px-6 py-4 font-bold">กลุ่มสาระฯ</th>
              <th className="px-6 py-4 font-bold">ครูที่ปรึกษาชั้น</th>
              <th className="hidden px-6 py-4 font-bold md:table-cell">ข้อมูลติดต่อ</th>
              <th className="px-6 py-4 font-bold text-right">จัดการ</th>
            </tr>
          </thead>
          <tbody>
            {filteredTeachers.map((t) => (
              <tr key={t.id} className="bg-white border-b border-slate-100 hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 font-medium text-slate-900">{t.teacherId}</td>
                <td className="px-6 py-4 font-medium text-slate-800">{t.name}</td>
                <td className="px-6 py-4">
                  <span className="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-md font-medium text-xs border border-amber-100">
                    {t.department}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {t.advisoryClass !== 'ไม่มี' && t.advisoryClass ? (
                    <span className="px-2 py-1 bg-emerald-50 text-emerald-700 rounded-md font-bold text-xs">{t.advisoryClass}</span>
                  ) : (
                    <span className="text-slate-400 text-xs">-</span>
                  )}
                </td>
                <td className="hidden px-6 py-4 text-slate-500 md:table-cell">
                  <div className="flex flex-col gap-1">
                    <span className="flex items-center gap-1"><Mail size={12} /> {t.email}</span>
                    <span className="text-xs">{t.phone}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(t)} className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 h-8 w-8">
                      <Edit size={16} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(t.id)} className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 h-8 w-8">
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 md:p-6 bg-slate-900/50 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl my-auto flex flex-col max-h-[90vh] relative">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white rounded-t-2xl z-10 sticky top-0 shrink-0">
              <h3 className="text-lg font-bold text-slate-800">
                {editingTeacher ? 'แก้ไขข้อมูลครู' : 'เพิ่มข้อมูลครู'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-xl font-bold">
                ✕
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <form id="teacher-form" onSubmit={handleSaveModal} className="grid grid-cols-1 md:grid-cols-12 gap-x-8 gap-y-4">
                
                {/* Left Column */}
                <div className="md:col-span-5 space-y-4">
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">ตำแหน่ง</label>
                    <select name="t-position" defaultValue={editingTeacher?.position || ''} className="col-span-2 rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 bg-white" required>
                      <option value="">กรุณาเลือกตำแหน่ง</option>
                      {positions.map(position => <option key={position.id} value={position.name}>{position.name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">คำนำหน้า</label>
                    <div className="col-span-2 flex gap-2">
                      <select name="t-prefix" defaultValue={editingNameParts.prefix} className="w-full rounded-md border border-slate-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 bg-white">
                        <option value="">กรุณาเลือก</option>
                        {teacherPrefixes.map(prefix => <option key={prefix} value={prefix}>{prefix}</option>)}
                        {editingNameParts.prefix && !teacherPrefixes.includes(editingNameParts.prefix) && <option value={editingNameParts.prefix}>{editingNameParts.prefix}</option>}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">ชื่อ</label>
                    <Input name="t-firstname" defaultValue={editingNameParts.firstName} required className="col-span-2 border-pink-500 focus:ring-pink-500" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">ชื่อ (EN)</label>
                    <Input name="t-firstname_en" defaultValue={editingTeacher?.nameEn || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">เลขบัตรประชาชน</label>
                    <Input name="t-idcard" defaultValue={editingTeacher?.nationalId || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">ที่อยู่บ้านเลขที่</label>
                    <Input name="t-houseno" defaultValue={editingTeacher?.houseNo || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">ซอย</label>
                    <Input name="t-soi" defaultValue={editingTeacher?.soi || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">แขวง/ตำบล</label>
                    <Input name="t-subdistrict" defaultValue={editingTeacher?.subdistrict || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">จังหวัด</label>
                    <Input name="t-province" defaultValue={editingTeacher?.province || ''} placeholder="ชื่อจังหวัด" className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">เบอร์โทรศัพท์มือถือ</label>
                    <Input name="t-phone" defaultValue={editingTeacher?.phone} required className="col-span-2 border-pink-500 focus:ring-pink-500" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">รหัสผ่าน</label>
                    <Input type="password" className="col-span-2 border-pink-500 focus:ring-pink-500" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">ยืนยันรหัสผ่าน</label>
                    <Input type="password" className="col-span-2 border-pink-500 focus:ring-pink-500" />
                  </div>
                </div>

                {/* Right Column */}
                <div className="md:col-span-5 space-y-4">
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">รหัสอ้างอิง</label>
                    <Input name="t-ref" defaultValue={editingTeacher?.teacherId} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">รหัสบัตร</label>
                    <Input name="t-cardid" defaultValue={editingTeacher?.cardId || ''} className="col-span-2 bg-slate-100" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">นามสกุล</label>
                    <Input name="t-lastname" defaultValue={editingNameParts.lastName} required className="col-span-2 border-pink-500 focus:ring-pink-500" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">นามสกุล (EN)</label>
                    <Input name="t-lastname_en" defaultValue={editingTeacher?.lastNameEn || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">วัน/เดือน/ปี เกิด</label>
                    <Input name="t-birthdate" defaultValue={editingTeacher?.birthDate || ''} placeholder="14/09/2569" className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">หมู่ที่</label>
                    <Input name="t-moo" defaultValue={editingTeacher?.moo || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">ถนน</label>
                    <Input name="t-street" defaultValue={editingTeacher?.street || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">เขต /อำเภอ</label>
                    <Input name="t-district" defaultValue={editingTeacher?.district || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">รหัสไปรษณีย์</label>
                    <Input name="t-zipcode" defaultValue={editingTeacher?.postalCode || ''} className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">อีเมล</label>
                    <Input name="t-email" defaultValue={editingTeacher?.email} type="email" className="col-span-2" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">สถานะครู</label>
                    <select name="t-status" defaultValue={editingTeacher?.status || 'ปฏิบัติงานปกติ'} className="col-span-2 rounded-md border border-pink-500 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 bg-white" required>
                      {masterData.staffStatuses.filter(item => item.active).map(item => <option key={item.id} value={item.name}>{item.name}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center">
                    <label className="text-sm font-medium text-slate-700 text-right pr-2">บทบาท</label>
                    <select name="t-role" defaultValue={editingTeacher?.customRoleId || ''} className="col-span-2 rounded-md border border-pink-500 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 bg-white" required>
                      <option value="">{teacherRoles.length ? 'กรุณาเลือกบทบาท' : 'กรุณาเพิ่มบทบาทครูก่อน'}</option>
                      {teacherRoles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
                    </select>
                  </div>
                </div>

                {/* Far Right Column (Image) */}
                <div className="md:col-span-2 flex flex-col items-center pt-4">
                  <span className="text-sm font-medium text-slate-700 mb-2">รูปภาพ</span>
                  <div className="w-32 h-40 bg-slate-100 flex items-center justify-center text-slate-400 border-2 border-slate-300 overflow-hidden relative mb-3">
                    {/* Placeholder with crossed lines and LOGO text */}
                    <div className="absolute inset-0">
                      <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                         <line x1="0" y1="0" x2="100%" y2="100%" stroke="#cbd5e1" strokeWidth="2" />
                         <line x1="100%" y1="0" x2="0" y2="100%" stroke="#cbd5e1" strokeWidth="2" />
                      </svg>
                    </div>
                    <span className="font-bold text-slate-300 z-10 text-xl tracking-wider">LOGO</span>
                  </div>
                  <div className="flex flex-col gap-2 w-full max-w-32">
                    <Button type="button" className="bg-pink-600 hover:bg-pink-700 text-white w-full h-8 text-sm">เลือกรูปภาพ</Button>
                    <Button type="button" className="bg-red-500 hover:bg-red-600 text-white w-full h-8 flex justify-center items-center">
                      <Trash2 size={14} />
                    </Button>
                  </div>
                  <p className="text-[11px] text-red-500 mt-4 text-center">* ขนาดรูปแนะนำ 150 x 200 Pixel</p>
                </div>

              </form>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-center gap-3 shrink-0 rounded-b-2xl z-10 sticky bottom-0">
              <Button type="submit" form="teacher-form" className="bg-pink-600 hover:bg-pink-700 text-white min-w-25">บันทึก</Button>
              <Button type="button" onClick={() => setIsModalOpen(false)} className="bg-pink-600 hover:bg-pink-700 text-white min-w-25">ยกเลิก</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
