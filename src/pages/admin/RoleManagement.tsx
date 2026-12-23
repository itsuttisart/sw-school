import React, { useEffect, useState } from 'react';
import { Key, Pencil, Plus, Search, ShieldCheck, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import Swal from 'sweetalert2';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

type AccountRole = 'admin' | 'teacher' | 'student' | 'parent';
type AudienceRole = Exclude<AccountRole, 'admin'>;
type PermissionAction = 'can_view' | 'can_create' | 'can_update' | 'can_delete';
type MenuPermission = Record<PermissionAction, boolean>;
type CustomRole = { id: string; name: string; category: AudienceRole; description: string; active: boolean };
type MenuRow = { key: string; label: string; route: string | null; section: string; sort_order: number };
type ProfileRow = { id: string; name: string; department: string; position: string; role: AccountRole; custom_role_id: string | null };
type EditingRole = { id?: string; code: AccountRole; name: string };

const audienceRoles: Array<{ code: AudienceRole; name: string }> = [
  { code: 'teacher', name: 'ครู/บุคลากร' },
  { code: 'student', name: 'นักเรียน' },
  { code: 'parent', name: 'ผู้ปกครอง' },
];

const systemRoleNames: Record<AccountRole, string> = {
  admin: 'แอดมินสูงสุด',
  teacher: 'ครู/บุคลากร',
  student: 'นักเรียน',
  parent: 'ผู้ปกครอง',
};

const menuKeysByRole: Record<AudienceRole, Set<string>> = {
  teacher: new Set([
    'dashboard', 'staff_attendance', 'teacher_schedule', 'subject_attendance', 'prayer_attendance',
    'grading', 'scan_attendance', 'student_list', 'student_info', 'parent_info', 'parent_chat', 'submit_leave', 'leave_requests',
  ]),
  student: new Set([
    'dashboard', 'student_profile', 'student_documents', 'student_activities', 'student_schedule',
    'student_attendance', 'homework', 'submit_leave', 'scores', 'grades', 'news', 'calendar', 'notifications',
  ]),
  parent: new Set([
    'dashboard', 'children', 'child_attendance', 'student_schedule', 'homework', 'scores', 'grades',
    'news', 'calendar', 'teacher_chat', 'submit_leave', 'notifications',
  ]),
};

const noPermissions = (): MenuPermission => ({
  can_view: false,
  can_create: false,
  can_update: false,
  can_delete: false,
});

export function AdminRoleManagement() {
  const [activeTab, setActiveTab] = useState<'roles' | 'assign'>('roles');

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
      <header className="mb-8">
        <h2 className="flex items-center gap-2 text-2xl font-bold text-slate-800">
          <ShieldCheck className="text-emerald-500" /> จัดการสิทธิ์การใช้งาน/บทบาท
        </h2>
        <p className="mt-1 text-sm text-slate-500">กำหนดบทบาทแยกตามประเภทผู้ใช้ และสิทธิ์ดู เพิ่ม แก้ไข หรือลบในแต่ละเมนู</p>
      </header>

      <div className="mb-8 flex gap-2 border-b border-slate-200 pb-4">
        <button
          type="button"
          onClick={() => setActiveTab('roles')}
          className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${activeTab === 'roles' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-transparent text-slate-500 hover:bg-slate-50'}`}
        >
          <span className="flex items-center gap-2"><ShieldCheck size={16} /> โครงสร้างและสิทธิ์บทบาท</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('assign')}
          className={`rounded-xl border px-4 py-2 text-sm font-bold transition-colors ${activeTab === 'assign' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-transparent text-slate-500 hover:bg-slate-50'}`}
        >
          <span className="flex items-center gap-2"><Users size={16} /> มอบหมายบทบาทให้บัญชี</span>
        </button>
      </div>

      {activeTab === 'roles' ? <ManageRoles /> : <AssignRoles />}
    </div>
  );
}

function ManageRoles() {
  const [category, setCategory] = useState<AudienceRole>('teacher');
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [menuRows, setMenuRows] = useState<MenuRow[]>([]);
  const [editingRole, setEditingRole] = useState<EditingRole | null>(null);
  const [permissions, setPermissions] = useState<Record<string, MenuPermission>>({});
  const categoryMenus = menuRows.filter(menu => menuKeysByRole[category].has(menu.key));

  const loadData = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const [roleResult, menuResult] = await Promise.all([
      supabase.from('custom_roles').select('id,name,category,description,active').order('name'),
      supabase.from('menu_items').select('key,label,route,section,sort_order').eq('active', true).order('sort_order'),
    ]);
    if (roleResult.error || menuResult.error) {
      Swal.fire('โหลดข้อมูลบทบาทไม่สำเร็จ', (roleResult.error || menuResult.error)?.message, 'error');
      return;
    }
    setRoles((roleResult.data || []) as CustomRole[]);
    setMenuRows((menuResult.data || []) as MenuRow[]);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const openPermissions = async (role: EditingRole) => {
    if (!isSupabaseConfigured || !supabase) {
      Swal.fire('ไม่พบการเชื่อมต่อ Supabase', 'ต้องเชื่อมต่อ Supabase ก่อนตั้งค่าสิทธิ์', 'error');
      return;
    }
    setEditingRole(role);
    let resultRows: Array<{ menu_key: string; allowed?: boolean; can_view?: boolean; can_create?: boolean; can_update?: boolean; can_delete?: boolean }> = [];
    if (role.id) {
      const { data, error } = await supabase.from('custom_role_menu_permissions')
        .select('menu_key,can_view,can_create,can_update,can_delete')
        .eq('role_id', role.id);
      if (error) {
        setEditingRole(null);
        Swal.fire('โหลดสิทธิ์ไม่สำเร็จ', error.message, 'error');
        return;
      }
      resultRows = data || [];
    } else {
      const { data, error } = await supabase.from('role_menu_permissions')
        .select('menu_key,allowed,can_view,can_create,can_update,can_delete')
        .eq('role', role.code);
      if (error) {
        setEditingRole(null);
        Swal.fire('โหลดสิทธิ์ไม่สำเร็จ', error.message, 'error');
        return;
      }
      resultRows = data || [];
    }

    const next: Record<string, MenuPermission> = {};
    for (const row of resultRows) {
      next[row.menu_key] = {
        can_view: row.can_view ?? row.allowed ?? false,
        can_create: row.can_create ?? false,
        can_update: row.can_update ?? false,
        can_delete: row.can_delete ?? false,
      };
    }
    setPermissions(next);
  };

  const togglePermission = (menuKey: string, action: PermissionAction, checked: boolean) => {
    setPermissions(current => {
      const nextPermission = { ...(current[menuKey] || noPermissions()) };
      nextPermission[action] = checked;
      if (action === 'can_view' && !checked) {
        nextPermission.can_create = false;
        nextPermission.can_update = false;
        nextPermission.can_delete = false;
      } else if (action !== 'can_view' && checked) {
        nextPermission.can_view = true;
      }
      return { ...current, [menuKey]: nextPermission };
    });
  };

  const savePermissions = async () => {
    if (!editingRole || !supabase) return;
    const rows = categoryMenus.map(menu => ({
      menu_key: menu.key,
      ...(editingRole.id ? { role_id: editingRole.id } : { role: editingRole.code }),
      ...(permissions[menu.key] || noPermissions()),
      ...(!editingRole.id ? { allowed: permissions[menu.key]?.can_view || false } : {}),
    }));

    const result = editingRole.id
      ? await supabase.from('custom_role_menu_permissions').upsert(rows, { onConflict: 'role_id,menu_key' })
      : await supabase.from('role_menu_permissions').upsert(rows, { onConflict: 'role,menu_key' });
    if (result.error) {
      Swal.fire('บันทึกสิทธิ์ไม่สำเร็จ', result.error.message, 'error');
      return;
    }
    setEditingRole(null);
    await Swal.fire('บันทึกแล้ว', `อัปเดตสิทธิ์ของ ${editingRole.name} เรียบร้อย`, 'success');
  };

  const createRole = async () => {
    const result = await Swal.fire({
      title: `เพิ่มบทบาท${systemRoleNames[category]}`,
      html: '<input id="custom-role-name" class="swal2-input" placeholder="ชื่อบทบาท"><textarea id="custom-role-description" class="swal2-textarea" placeholder="รายละเอียดบทบาท"></textarea>',
      showCancelButton: true,
      confirmButtonText: 'สร้างบทบาท',
      cancelButtonText: 'ยกเลิก',
      preConfirm: () => {
        const name = (document.getElementById('custom-role-name') as HTMLInputElement).value.trim();
        const description = (document.getElementById('custom-role-description') as HTMLTextAreaElement).value.trim();
        if (!name) {
          Swal.showValidationMessage('กรุณากรอกชื่อบทบาท');
          return false;
        }
        return { name, description };
      },
    });
    if (!result.isConfirmed || !result.value || !supabase) return;
    const { data, error } = await supabase.from('custom_roles')
      .insert({ ...result.value, category })
      .select('id,name,category,description,active')
      .single();
    if (error) {
      Swal.fire('สร้างบทบาทไม่สำเร็จ', error.message, 'error');
      return;
    }
    setRoles(current => [...current, data as CustomRole]);
  };

  const editRole = async (role: CustomRole) => {
    const result = await Swal.fire({
      title: 'แก้ไขบทบาท',
      html: `<input id="custom-role-name" class="swal2-input" value="${role.name.replace(/[&<>"']/g, '')}" placeholder="ชื่อบทบาท"><textarea id="custom-role-description" class="swal2-textarea" placeholder="รายละเอียดบทบาท">${role.description.replace(/[&<>"']/g, '')}</textarea>`,
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก',
      preConfirm: () => {
        const name = (document.getElementById('custom-role-name') as HTMLInputElement).value.trim();
        const description = (document.getElementById('custom-role-description') as HTMLTextAreaElement).value.trim();
        if (!name) {
          Swal.showValidationMessage('กรุณากรอกชื่อบทบาท');
          return false;
        }
        return { name, description };
      },
    });
    if (!result.isConfirmed || !result.value || !supabase) return;
    const { data, error } = await supabase.from('custom_roles').update(result.value)
      .eq('id', role.id)
      .select('id,name,category,description,active')
      .single();
    if (error) {
      Swal.fire('แก้ไขบทบาทไม่สำเร็จ', error.message, 'error');
      return;
    }
    setRoles(current => current.map(item => item.id === role.id ? data as CustomRole : item));
  };

  const deleteRole = async (role: CustomRole) => {
    const result = await Swal.fire({
      title: `ลบบทบาท “${role.name}”?`,
      text: 'บัญชีที่ใช้บทบาทนี้จะกลับไปใช้สิทธิ์พื้นฐานของประเภทบัญชี',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบบทบาท',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#e11d48',
    });
    if (!result.isConfirmed || !supabase) return;
    const { error } = await supabase.from('custom_roles').delete().eq('id', role.id);
    if (error) {
      Swal.fire('ลบบทบาทไม่สำเร็จ', error.message, 'error');
      return;
    }
    setRoles(current => current.filter(item => item.id !== role.id));
  };

  return (
    <div className="space-y-6">
      {editingRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <section className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 p-5">
              <div>
                <h3 className="text-lg font-bold text-slate-800">สิทธิ์ของ {editingRole.name}</h3>
                <p className="text-sm text-slate-500">การเลือกเพิ่ม/แก้ไข/ลบจะเปิดสิทธิ์ดูเมนูนั้นให้อัตโนมัติ</p>
              </div>
              <button type="button" onClick={() => setEditingRole(null)} aria-label="ปิด" className="rounded-full p-2 text-slate-500 hover:bg-slate-200">✕</button>
            </header>
            <div className="overflow-auto p-5">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="sticky top-0 bg-white text-slate-700">
                  <tr className="border-b-2 border-slate-200">
                    <th className="px-3 py-3">เมนู</th>
                    <th className="px-3 py-3">กลุ่ม</th>
                    <th className="px-2 py-3 text-center">ดู</th>
                    <th className="px-2 py-3 text-center">เพิ่ม</th>
                    <th className="px-2 py-3 text-center">แก้ไข</th>
                    <th className="px-2 py-3 text-center">ลบ</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryMenus.map(menu => {
                    const permission = permissions[menu.key] || noPermissions();
                    return (
                      <tr key={menu.key} className="border-b border-slate-100">
                        <td className="px-3 py-3 font-semibold text-slate-800">{menu.label}</td>
                        <td className="px-3 py-3 text-slate-500">{menu.section || '-'}</td>
                        {(['can_view', 'can_create', 'can_update', 'can_delete'] as PermissionAction[]).map(action => (
                          <td key={action} className="px-2 py-3 text-center">
                            <input
                              type="checkbox"
                              aria-label={`${menu.label} ${action}`}
                              checked={permission[action]}
                              disabled={action !== 'can_view' && !permission.can_view}
                              onChange={event => togglePermission(menu.key, action, event.target.checked)}
                              className="h-5 w-5 rounded text-emerald-600 focus:ring-emerald-500"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {categoryMenus.length === 0 && <p className="p-8 text-center text-sm text-slate-500">ไม่พบเมนูสำหรับประเภทบัญชีนี้</p>}
            </div>
            <footer className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 p-5">
              <Button variant="outline" onClick={() => setEditingRole(null)}>ยกเลิก</Button>
              <Button onClick={() => void savePermissions()}>บันทึกสิทธิ์</Button>
            </footer>
          </section>
        </div>
      )}

      <nav className="flex flex-wrap gap-2" aria-label="เลือกประเภทบัญชี">
        {audienceRoles.map(role => (
          <button key={role.code} type="button" onClick={() => setCategory(role.code)} className={`rounded-xl border px-4 py-2 text-sm font-bold ${category === role.code ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
            {role.name}
          </button>
        ))}
      </nav>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-bold text-slate-800">บทบาท: {systemRoleNames[category]}</h3>
          <p className="text-sm text-slate-500">ประเภทบัญชีระบบยังคงเดิมเพื่อแยกเมนูครู นักเรียน และผู้ปกครอง</p>
        </div>
        <Button type="button" onClick={() => void createRole()}><Plus size={16} className="mr-2" />เพิ่มบทบาท</Button>
      </div>

      {category === 'teacher' && (
        <article className="flex flex-col justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
          <div>
            <h4 className="font-bold text-amber-900">แอดมินสูงสุด</h4>
            <p className="text-sm text-amber-800">มีสิทธิ์เต็มทุกเมนูและจัดการบทบาทได้เสมอ เพื่อป้องกันการล็อกตัวเองออกจากระบบ</p>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-amber-800">สงวนสิทธิ์เต็ม</span>
        </article>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h4 className="font-bold text-slate-800">{systemRoleNames[category]} (พื้นฐาน)</h4>
            <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase text-slate-500">ค่าเริ่มต้น</span>
          </div>
          <p className="mb-5 flex-1 text-sm text-slate-500">สิทธิ์พื้นฐานที่ใช้เมื่อบัญชียังไม่ได้รับบทบาทย่อย</p>
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={() => void openPermissions({ code: category, name: systemRoleNames[category] })}>
              <Key size={14} className="mr-1.5" />จัดการสิทธิ์
            </Button>
          </div>
        </article>

        {roles.filter(role => role.category === category).map(role => (
          <article key={role.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h4 className="font-bold text-slate-800">{role.name}</h4>
                <span className="mt-1 inline-block rounded-md bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700">{systemRoleNames[role.category]}</span>
              </div>
              <span className={`rounded-md px-2 py-1 text-[10px] font-bold ${role.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{role.active ? 'ใช้งาน' : 'ปิดใช้งาน'}</span>
            </div>
            <p className="mb-5 flex-1 text-sm text-slate-500">{role.description || 'ไม่มีรายละเอียดบทบาท'}</p>
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <Button type="button" variant="outline" size="sm" onClick={() => void openPermissions({ id: role.id, code: role.category, name: role.name })}>
                <Key size={14} className="mr-1.5" />สิทธิ์
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => void editRole(role)} aria-label={`แก้ไข ${role.name}`}><Pencil size={15} /></Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => void deleteRole(role)} aria-label={`ลบ ${role.name}`} className="text-rose-600"><Trash2 size={15} /></Button>
            </div>
          </article>
        ))}
      </div>
      {roles.filter(role => role.category === category).length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">ยังไม่มีบทบาทย่อยในประเภทนี้</p>
      )}
    </div>
  );
}

function AssignRoles() {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<AccountRole | 'all'>('all');
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [roles, setRoles] = useState<CustomRole[]>([]);

  const loadProfiles = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    const [profileResult, roleResult] = await Promise.all([
      supabase.from('profiles').select('id,name,department,position,role,custom_role_id').order('name'),
      supabase.from('custom_roles').select('id,name,category,description,active').eq('active', true).order('name'),
    ]);
    if (profileResult.error || roleResult.error) {
      Swal.fire('โหลดบัญชีไม่สำเร็จ', (profileResult.error || roleResult.error)?.message, 'error');
      return;
    }
    setProfiles((profileResult.data || []) as ProfileRow[]);
    setRoles((roleResult.data || []) as CustomRole[]);
  };

  useEffect(() => {
    void loadProfiles();
  }, []);

  const updateProfile = async (profile: ProfileRow, changes: { role?: AccountRole; custom_role_id?: string | null }) => {
    if (!supabase || profile.role === 'admin') return;
    const update = {
      ...changes,
      ...(changes.role && changes.role !== profile.role ? { custom_role_id: null } : {}),
    };
    const { error } = await supabase.from('profiles').update(update).eq('id', profile.id);
    if (error) {
      Swal.fire('เปลี่ยนบทบาทไม่สำเร็จ', error.message, 'error');
      return;
    }
    setProfiles(current => current.map(item => item.id === profile.id ? { ...item, ...update } : item));
  };

  const visibleProfiles = profiles.filter(profile =>
    (categoryFilter === 'all' || profile.role === categoryFilter)
    && `${profile.name} ${profile.department} ${profile.position}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-slate-800">มอบหมายประเภทบัญชีและบทบาทย่อย</h3>
        <p className="text-sm text-slate-500">บัญชีแอดมินสูงสุดและประเภทบัญชีหลักไม่สามารถยกระดับจากหน้าจอนี้ได้</p>
      </div>
      <div className="flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <Input placeholder="ค้นหาชื่อหรือฝ่าย..." value={searchTerm} onChange={event => setSearchTerm(event.target.value)} className="bg-slate-50 pl-10" />
        </div>
        <select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value as AccountRole | 'all')} className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
          <option value="all">ทุกประเภทบัญชี</option>
          <option value="admin">แอดมินสูงสุด</option>
          {audienceRoles.map(role => <option key={role.code} value={role.code}>{role.name}</option>)}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[760px] text-left text-sm text-slate-600">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-700">
            <tr>
              <th className="px-4 py-3 font-bold">ชื่อบัญชี</th>
              <th className="px-4 py-3 font-bold">ฝ่าย/ตำแหน่ง</th>
              <th className="px-4 py-3 font-bold">ประเภทบัญชี</th>
              <th className="px-4 py-3 font-bold">บทบาทย่อย</th>
            </tr>
          </thead>
          <tbody>
            {visibleProfiles.map(profile => (
              <tr key={profile.id} className="border-b border-slate-100 bg-white">
                <td className="px-4 py-3 font-semibold text-slate-900">{profile.name || '-'}</td>
                <td className="px-4 py-3">{profile.position || profile.department || '-'}</td>
                <td className="px-4 py-3">
                  {profile.role === 'admin' ? (
                    <span className="rounded-md bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">แอดมินสูงสุด</span>
                  ) : (
                    <select value={profile.role} onChange={event => void updateProfile(profile, { role: event.target.value as AudienceRole })} className="rounded-md border border-slate-200 bg-white px-2 py-1.5">
                      {audienceRoles.map(role => <option key={role.code} value={role.code}>{role.name}</option>)}
                    </select>
                  )}
                </td>
                <td className="px-4 py-3">
                  {profile.role === 'admin' ? (
                    <span className="text-slate-400">สิทธิ์เต็ม</span>
                  ) : (
                    <select value={profile.custom_role_id || ''} onChange={event => void updateProfile(profile, { custom_role_id: event.target.value || null })} className="w-full max-w-64 rounded-md border border-slate-200 bg-white px-2 py-1.5">
                      <option value="">สิทธิ์พื้นฐาน ({systemRoleNames[profile.role]})</option>
                      {roles.filter(role => role.category === profile.role).map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
                    </select>
                  )}
                </td>
              </tr>
            ))}
            {visibleProfiles.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-slate-500">ไม่พบบัญชีตามเงื่อนไข</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
