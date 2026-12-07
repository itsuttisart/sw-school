import { mockUsers } from '@/lib/data';
import { MasterDataItem, SchoolData, User } from '@/lib/types';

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
  return publish(updater(snapshot));
}

export function saveSchoolUser(user: User) {
  return updateSchoolData(current => {
    const existing = current.users.find(candidate => candidate.id === user.id);
    const savedUser = existing ? { ...existing, ...user, password: user.password ?? existing.password } : user;
    return { ...current, users: existing ? current.users.map(candidate => candidate.id === user.id ? savedUser : candidate) : [...current.users, savedUser] };
  });
}

export function deleteSchoolUser(userId: string) {
  return updateSchoolData(current => {
    const users = current.users.filter(user => user.id !== userId).map(user => ({
      ...user,
      childrenIds: user.childrenIds?.filter(childId => childId !== userId),
      parentIds: user.parentIds?.filter(parentId => parentId !== userId)
    }));
    return { ...current, users };
  });
}

export function updateMasterData<K extends keyof SchoolData['masterData']>(key: K, items: SchoolData['masterData'][K]) {
  return updateSchoolData(current => ({ ...current, masterData: { ...current.masterData, [key]: items } }));
}

export function getUsersByRole(role: User['role']) {
  return snapshot.users.filter(user => user.role === role);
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
