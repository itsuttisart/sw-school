export type Role = 'admin' | 'teacher' | 'student' | 'parent';

export interface User {
  id: string;
  name: string;
  role: Role;
  customRoleId?: string;
  avatar?: string;
  password?: string;
  username?: string; // admin
  phone?: string; // teacher, parent
  email?: string;
  province?: string;
  district?: string;
  subdistrict?: string;
  address?: string;
  studentId?: string; // student
  firstName?: string;
  lastName?: string;
  nickname?: string;
  educationLevel?: string;
  classFullName?: string;
  nationality?: string;
  ethnicity?: string;
  religion?: string;
  bloodType?: string;
  provinceCode?: string;
  teacherId?: string;
  department?: string;
  position?: string;
  prefix?: string;
  nameEn?: string;
  lastNameEn?: string;
  nationalId?: string;
  birthDate?: string;
  houseNo?: string;
  moo?: string;
  soi?: string;
  street?: string;
  postalCode?: string;
  cardId?: string;
  referenceId?: string;
  showMobilePhone?: boolean;
  showEmail?: boolean;
  advisoryClass?: string;
  parentIds?: string[];
  relationship?: string;
  status?: string;
  studentType?: string;
  studentNumber?: string;
  addressDetails?: string;
  // Specific fields
  class?: string; // student
  religionClass?: string;
  childrenIds?: string[]; // parent
}

export type MasterDataItem = { id: string; name: string; active: boolean };

export interface SchoolData {
  users: User[];
  masterData: {
    studentLeaveTypes: MasterDataItem[];
    staffLeaveTypes: MasterDataItem[];
    studentStatuses: MasterDataItem[];
    staffStatuses: MasterDataItem[];
  };
}

export interface StudentStats {
  gpa: number;
  attendance: number; // percentage
  missingAssignments: number;
}
