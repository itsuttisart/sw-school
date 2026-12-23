import { mockUsers } from '@/lib/data';
import { MasterDataItem, SchoolData, User } from '@/lib/types';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

const STORAGE_KEY = 'sw-school:canonical-data';
const listeners = new Set<() => void>();
const createItems = (items: string[]): MasterDataItem[] => items.map((name, index) => ({ id: `${index + 1}`, name, active: true }));

const initialUsers: User[] = [
  { ...mockUsers[0] },
  { ...mockUsers[1], teacherId: 'T001', department: 'กลุ่มสาระฯ วิทยาศาสตร์', advisoryClass: 'ม.2/1', email: 'somchai@school.ac.th' },
  { ...mockUsers[2], name: 'อาหมัด', studentId: '65001', class: 'ม.2/1', studentNumber: '15', status: 'กำลังศึกษา', parentIds: ['u5'] },
  { ...mockUsers[3], name: 'ฟาตีมะห์', studentId: '65002', class: 'ม.2/1', studentNumber: '16', status: 'กำลังศึกษา', parentIds: ['u5'] },
  { ...mockUsers[4], relationship: 'ผู้ปกครอง', address: 'ไม่ระบุที่อยู่' },
  { id: 't002', name: 'มานะ ขยันยิ่ง', role: 'teacher', teacherId: 'T002', department: 'กลุ่มสาระฯ คณิตศาสตร์', advisoryClass: 'ม.1/2', phone: '082-345-6789', email: 'mana@school.ac.th' },
  { id: 't003', name: 'วิไล สวยงาม', role: 'teacher', teacherId: 'T003', department: 'กลุ่มสาระฯ ภาษาต่างประเทศ', advisoryClass: 'ม.2/1', phone: '083-456-7890', email: 'wilai@school.ac.th' },
  { id: 's65030', name: 'สมชาย ใจดี', role: 'student', studentId: '65030', class: 'ม.4/2', phone: '082-333-4444', status: 'กำลังศึกษา' },
  { id: 'p002', name: 'สมปอง ใจดี', role: 'parent', phone: '089-876-5432', childrenIds: ['s65030'], address: '123 ถ.สุขุมวิท กทม.', relationship: 'บิดา' },
  { id: 'p003', name: 'สมศรี รักเรียน', role: 'parent', phone: '088-765-4321', childrenIds: ['u4'], address: '456 ถ.เพชรบุรี กทม.', relationship: 'มารดา' },
  { id: 'p004', name: 'มานี อดทน', role: 'parent', phone: '087-654-3210', childrenIds: [], address: '789 ถ.ลาดพร้าว กทม.', relationship: 'ผู้ปกครอง' }
];

const initialData: SchoolData = {
  users: initialUsers,
  masterData: {
    studentLeaveTypes: createItems(['ลาป่วย', 'ลากิจส่วนตัว']),
    staffLeaveTypes: createItems(['ลาป่วย', 'ลากิจส่วนตัว', 'ลาคลอดบุตร', 'ลาพักผ่อน']),
    studentStatuses: createItems(['กำลังศึกษา', 'จบการศึกษา', 'ลาออก', 'ย้ายสถานศึกษา', 'พักการเรียน']),
    staffStatuses: createItems(['ปฏิบัติงานปกติ', 'ลาศึกษาต่อ', 'ลาออก', 'เกษียณอายุ', 'ย้ายสถานศึกษา'])
  }
};

function loadInitialData(): SchoolData {
  const users = initialUsers.map(user => {
    try {
      const profile = localStorage.getItem(`sw-school:profile:${user.id}`);
      return profile ? { ...user, ...JSON.parse(profile) as Partial<User>, id: user.id, role: user.role } : user;
    } catch {
      return user;
    }
  });
  return { ...initialData, users };
}

function readData(): SchoolData {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<SchoolData>;
      if (Array.isArray(parsed.users) && parsed.masterData) {
        return { users: parsed.users, masterData: { ...initialData.masterData, ...parsed.masterData } };
      }
    }
  } catch {
    // A malformed store is safely re-seeded from the known demo data.
  }
  return loadInitialData();
}

let snapshot = readData();

function publish(next: SchoolData) {
  snapshot = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  listeners.forEach(listener => listener());
  window.dispatchEvent(new CustomEvent('sw-school:data-updated', { detail: { key: STORAGE_KEY } }));
  return true;
}

export function getSchoolData() {
  return snapshot;
}

export function subscribeSchoolData(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function updateSchoolData(updater: (current: SchoolData) => SchoolData) {
  const next = updater(snapshot);
  const published = publish(next);

  if (isSupabaseConfigured && supabase) {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const profiles = next.users
      .filter(user => uuidPattern.test(user.id))
      .map(user => ({
        id: user.id,
        role: user.role,
        custom_role_id: user.customRoleId || null,
        name: user.name,
        username: user.username || null,
        phone: user.phone || null,
        email: user.email || null,
        student_id: user.studentId || null,
        teacher_id: user.teacherId || null,
        student_number: user.studentNumber || null,
        student_type: user.studentType || null,
        class_name: user.class || null,
        religion_class_name: user.religionClass || null,
        first_name: user.firstName || null,
        last_name: user.lastName || null,
        nickname: user.nickname || null,
        education_level: user.educationLevel || null,
        class_full_name: user.classFullName || null,
        nationality: user.nationality || null,
        ethnicity: user.ethnicity || null,
        religion: user.religion || null,
        blood_type: user.bloodType || null,
        province_code: user.provinceCode || null,
        advisory_class: user.advisoryClass || null,
        department: user.department || null,
        position: user.position || null,
        prefix: user.prefix || null,
        name_en: user.nameEn || null,
        last_name_en: user.lastNameEn || null,
        national_id: user.nationalId || null,
        birth_date: user.birthDate || null,
        house_no: user.houseNo || null,
        moo: user.moo || null,
        soi: user.soi || null,
        street: user.street || null,
        postal_code: user.postalCode || null,
        card_id: user.cardId || null,
        reference_id: user.referenceId || null,
        show_mobile_phone: user.showMobilePhone ?? true,
        show_email: user.showEmail ?? true,
        relationship: user.relationship || null,
        status: user.status || null,
        avatar_url: user.avatar || null,
        address: user.address || null,
        address_details: user.addressDetails || null,
        province: user.province || null,
        district: user.district || null,
        subdistrict: user.subdistrict || null
      }));

    if (profiles.length) {
      supabase.from('profiles').upsert(profiles).then(({ error }) => {
        if (!error) syncSchoolDataFromSupabase().catch(() => undefined);
      });
    }
  }

  return published;
}

export function saveSchoolUser(user: User) {
  const published = updateSchoolData(current => {
    const existing = current.users.find(candidate => candidate.id === user.id);
    const savedUser = existing ? { ...existing, ...user, password: user.password ?? existing.password } : user;
    return { ...current, users: existing ? current.users.map(candidate => candidate.id === user.id ? savedUser : candidate) : [...current.users, savedUser] };
  });
  return published;
}

async function adminProfileError(error: Error & { context?: unknown }) {
  if (error.context instanceof Response) {
    try {
      const body: unknown = await error.context.clone().json();
      if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
        return new Error(body.error);
      }
    } catch {
      return error;
    }
  }
  return error;
}

export async function createManagedProfile(user: Omit<User, 'id'> & Partial<Pick<User, 'id'>>, identifier: string, password: string) {
  if (!isSupabaseConfigured || !supabase) throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase');
  const { data, error } = await supabase.functions.invoke('admin-profile', {
    body: {
      action: 'create',
      identifier,
      password,
      role: user.role,
      customRoleId: user.customRoleId,
      name: user.name,
      phone: user.phone,
      email: user.email,
      studentId: user.studentId,
      teacherId: user.teacherId,
      studentNumber: user.studentNumber,
      studentType: user.studentType,
      className: user.class,
      religionClassName: user.religionClass,
      firstName: user.firstName,
      lastName: user.lastName,
      nickname: user.nickname,
      educationLevel: user.educationLevel,
      classFullName: user.classFullName,
      nationality: user.nationality,
      ethnicity: user.ethnicity,
      religion: user.religion,
      bloodType: user.bloodType,
      provinceCode: user.provinceCode,
      advisoryClass: user.advisoryClass,
      department: user.department,
      position: user.position,
      prefix: user.prefix,
      nameEn: user.nameEn,
      lastNameEn: user.lastNameEn,
      nationalId: user.nationalId,
      birthDate: user.birthDate,
      houseNo: user.houseNo,
      moo: user.moo,
      soi: user.soi,
      street: user.street,
      postalCode: user.postalCode,
      cardId: user.cardId,
      referenceId: user.referenceId,
      showMobilePhone: user.showMobilePhone,
      showEmail: user.showEmail,
      relationship: user.relationship,
      status: user.status,
      address: user.address,
      addressDetails: user.addressDetails,
      province: user.province,
      district: user.district,
      subdistrict: user.subdistrict,
    }
  });
  if (error) throw await adminProfileError(error);
  return data?.id as string | undefined;
}

export async function updateManagedProfile(user: User, identifier: string, password?: string) {
  if (!isSupabaseConfigured || !supabase) throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase');
  const { error } = await supabase.functions.invoke('admin-profile', {
    body: {
      action: 'update',
      id: user.id,
      identifier,
      password,
      role: user.role,
      customRoleId: user.customRoleId,
      name: user.name,
      phone: user.phone,
      email: user.email,
      studentId: user.studentId,
      teacherId: user.teacherId,
      studentNumber: user.studentNumber,
      studentType: user.studentType,
      className: user.class,
      religionClassName: user.religionClass,
      firstName: user.firstName,
      lastName: user.lastName,
      nickname: user.nickname,
      educationLevel: user.educationLevel,
      classFullName: user.classFullName,
      nationality: user.nationality,
      ethnicity: user.ethnicity,
      religion: user.religion,
      bloodType: user.bloodType,
      provinceCode: user.provinceCode,
      advisoryClass: user.advisoryClass,
      department: user.department,
      position: user.position,
      prefix: user.prefix,
      nameEn: user.nameEn,
      lastNameEn: user.lastNameEn,
      nationalId: user.nationalId,
      birthDate: user.birthDate,
      houseNo: user.houseNo,
      moo: user.moo,
      soi: user.soi,
      street: user.street,
      postalCode: user.postalCode,
      cardId: user.cardId,
      referenceId: user.referenceId,
      showMobilePhone: user.showMobilePhone,
      showEmail: user.showEmail,
      relationship: user.relationship,
      status: user.status,
      address: user.address,
      addressDetails: user.addressDetails,
      province: user.province,
      district: user.district,
      subdistrict: user.subdistrict,
    }
  });
  if (error) throw await adminProfileError(error);
  return true;
}

export async function deleteManagedProfile(userId: string) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.functions.invoke('admin-profile', {
      body: { action: 'delete', id: userId }
    });
    if (error) throw error;
  }
  deleteSchoolUser(userId);
}

export async function loadAdminSettings<T>(fallback: T): Promise<T> {
  if (!isSupabaseConfigured || !supabase) return fallback;
  const { data, error } = await supabase
    .from('school_settings')
    .select('admin_settings')
    .eq('id', 1)
    .maybeSingle();
  if (error || !data?.admin_settings) return fallback;
  return { ...fallback, ...(data.admin_settings as Partial<T>) };
}

export async function loadSchoolInformation<T>(fallback: T): Promise<T> {
  if (!isSupabaseConfigured || !supabase) return fallback;
  const { data, error } = await supabase
    .from('school_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  if (error || !data) return fallback;
  const fallbackRecord = fallback as Record<string, unknown>;
  return {
    ...fallbackRecord,
    code: data.school_code || fallbackRecord.code,
    name: data.name || fallbackRecord.name,
    shortName: data.short_name || fallbackRecord.shortName,
    nameEn: data.name_en || fallbackRecord.nameEn,
    shortNameEn: data.short_name_en || fallbackRecord.shortNameEn,
    phone: data.phone || fallbackRecord.phone,
    email: data.email || fallbackRecord.email,
    addressNo: data.address_no || fallbackRecord.addressNo,
    moo: data.moo || fallbackRecord.moo,
    subdistrict: data.subdistrict || fallbackRecord.subdistrict,
    district: data.district || fallbackRecord.district,
    province: data.province || fallbackRecord.province,
    postalCode: data.postal_code || fallbackRecord.postalCode,
    location: data.map_location || fallbackRecord.location,
    logo: fallbackRecord.logo,
    printLogo: fallbackRecord.printLogo,
  } as T;
}

export async function saveSchoolInformation(info: Record<string, unknown>) {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase
    .from('school_settings')
    .upsert({
      id: 1,
      school_code: String(info.code || ''),
      name: String(info.name || ''),
      short_name: String(info.shortName || ''),
      name_en: String(info.nameEn || ''),
      short_name_en: String(info.shortNameEn || ''),
      phone: String(info.phone || ''),
      email: String(info.email || ''),
      address_no: String(info.addressNo || ''),
      moo: String(info.moo || ''),
      subdistrict: String(info.subdistrict || ''),
      district: String(info.district || ''),
      province: String(info.province || ''),
      postal_code: String(info.postalCode || ''),
      map_location: String(info.location || ''),
      logo_path: String(info.logo || '') || null,
      print_logo_path: String(info.printLogo || '') || null,
    }, { onConflict: 'id' });
  if (error) throw error;
  return true;
}

export async function saveAdminSettings(settings: Record<string, unknown>) {
  if (!isSupabaseConfigured || !supabase) return false;
  const { error } = await supabase
    .from('school_settings')
    .upsert({ id: 1, admin_settings: settings }, { onConflict: 'id' });
  if (error) throw error;
  return true;
}

export function deleteSchoolUser(userId: string) {
  const published = updateSchoolData(current => {
    const users = current.users.filter(user => user.id !== userId).map(user => ({
      ...user,
      childrenIds: user.childrenIds?.filter(childId => childId !== userId),
      parentIds: user.parentIds?.filter(parentId => parentId !== userId)
    }));
    return { ...current, users };
  });

  if (isSupabaseConfigured && supabase) {
    supabase.from('profiles').delete().eq('id', userId).then(({ error }) => {
      if (!error) syncSchoolDataFromSupabase().catch(() => undefined);
    });
  }
  return published;
}

export function updateMasterData<K extends keyof SchoolData['masterData']>(key: K, items: SchoolData['masterData'][K]) {
  return updateSchoolData(current => ({ ...current, masterData: { ...current.masterData, [key]: items } }));
}

export function getUsersByRole(role: User['role']) {
  return snapshot.users.filter(user => user.role === role);
}

export async function loadSchedules() {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('class_schedules')
    .select('*')
    .order('weekday')
    .order('period_number');
  if (error) throw error;
  return (data || []).map(row => ({
    id: row.id,
    day: row.weekday,
    period: row.period_number,
    className: row.class_name,
    subjectId: row.subject_id || undefined,
    subject: row.subject_name,
    teacherId: row.teacher_id || undefined,
    teacher: row.teacher_name
  }));
}

export async function syncSchoolDataFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return false;

  const [{ data: profiles, error: profilesError }, { data: masterData, error: masterError }, { data: links, error: linksError }] =
    await Promise.all([
      supabase.from('profiles').select('*'),
      supabase.from('master_data').select('*').eq('active', true),
      supabase.from('parent_student_links').select('parent_id, student_id, relationship')
    ]);

  if (profilesError || masterError || linksError) {
    throw profilesError || masterError || linksError;
  }

  const parentIdsByStudent = new Map<string, string[]>();
  const childrenIdsByParent = new Map<string, string[]>();
  for (const link of links || []) {
    parentIdsByStudent.set(link.student_id, [
      ...(parentIdsByStudent.get(link.student_id) || []),
      link.parent_id
    ]);
    childrenIdsByParent.set(link.parent_id, [
      ...(childrenIdsByParent.get(link.parent_id) || []),
      link.student_id
    ]);
  }

  const users: User[] = (profiles || []).map(profile => ({
    id: profile.id,
    name: profile.name || profile.username || '',
    role: profile.role,
    customRoleId: profile.custom_role_id || undefined,
    username: profile.username || undefined,
    phone: profile.phone || undefined,
    email: profile.email || undefined,
    studentId: profile.student_id || undefined,
    firstName: profile.first_name || undefined,
    lastName: profile.last_name || undefined,
    nickname: profile.nickname || undefined,
    educationLevel: profile.education_level || undefined,
    classFullName: profile.class_full_name || undefined,
    nationality: profile.nationality || undefined,
    ethnicity: profile.ethnicity || undefined,
    religion: profile.religion || undefined,
    bloodType: profile.blood_type || undefined,
    provinceCode: profile.province_code || undefined,
    teacherId: profile.teacher_id || undefined,
    department: profile.department || undefined,
    position: profile.position || undefined,
    prefix: profile.prefix || undefined,
    nameEn: profile.name_en || undefined,
    lastNameEn: profile.last_name_en || undefined,
    nationalId: profile.national_id || undefined,
    birthDate: profile.birth_date || undefined,
    houseNo: profile.house_no || undefined,
    moo: profile.moo || undefined,
    soi: profile.soi || undefined,
    street: profile.street || undefined,
    postalCode: profile.postal_code || undefined,
    cardId: profile.card_id || undefined,
    referenceId: profile.reference_id || undefined,
    showMobilePhone: profile.show_mobile_phone ?? true,
    showEmail: profile.show_email ?? true,
    advisoryClass: profile.advisory_class || undefined,
    relationship: profile.relationship || undefined,
    status: profile.status || undefined,
    studentType: profile.student_type || undefined,
    studentNumber: profile.student_number || undefined,
    class: profile.class_name || undefined,
    religionClass: profile.religion_class_name || undefined,
    parentIds: parentIdsByStudent.get(profile.id),
    childrenIds: childrenIdsByParent.get(profile.id),
    province: profile.province || undefined,
    district: profile.district || undefined,
    subdistrict: profile.subdistrict || undefined,
    address: profile.address || undefined,
    addressDetails: profile.address_details || undefined,
    avatar: profile.avatar_url || undefined
  }));

  const dataByCategory = (category: string) => (masterData || [])
    .filter(item => item.category === category)
    .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    .map(item => ({ id: item.id, name: item.name, active: item.active }));

  publish({
    users,
    masterData: {
      studentLeaveTypes: dataByCategory('student_leave_type'),
      staffLeaveTypes: dataByCategory('staff_leave_type'),
      studentStatuses: dataByCategory('student_status'),
      staffStatuses: dataByCategory('staff_status')
    }
  });
  return true;
}

export function getLinkedStudents(parentId: string) {
  return snapshot.users.filter(user => user.role === 'student' && user.parentIds?.includes(parentId));
}

window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY) {
    snapshot = readData();
    listeners.forEach(listener => listener());
  }
});
