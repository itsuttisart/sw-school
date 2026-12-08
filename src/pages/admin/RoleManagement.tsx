import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Search, Filter, Settings, Key } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import Swal from 'sweetalert2';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

const SYSTEM_ROLES = [
  { id: 1, code: 'admin', name: 'ผู้ดูแลระบบสูงสุด', description: 'เข้าถึงและจัดการทุกเมนูและทุกข้อมูล', isSystem: true },
  { id: 2, code: 'teacher', name: 'ครู', description: 'เข้าถึงเมนูที่แอดมินกำหนดให้ครู', isSystem: true },
  { id: 3, code: 'student', name: 'นักเรียน', description: 'เข้าถึงเมนูที่แอดมินกำหนดให้นักเรียน', isSystem: true },
  { id: 4, code: 'parent', name: 'ผู้ปกครอง', description: 'เข้าถึงเมนูที่แอดมินกำหนดให้ผู้ปกครอง', isSystem: true },
];

export function AdminRoleManagement() {
  const [activeTab, setActiveTab] = useState<'roles' | 'assign'>('roles');

  return (
    <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <ShieldCheck className="text-emerald-500" /> จัดการสิทธิ์การใช้งาน/บทบาท
        </h2>
        <p className="text-slate-500 text-sm mt-1">สร้างบทบาทใหม่ และกำหนดสิทธิ์การเข้าถึงเมนูต่างๆ ให้กับบุคลากร</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-8 border-b border-slate-200 pb-4">
        <button
          onClick={() => setActiveTab('roles')}
          className={`px-4 py-2 text-sm font-bold rounded-xl transition-colors ${activeTab === 'roles' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'text-slate-500 hover:bg-slate-50 border border-transparent'}`}
        >
          <div className="flex items-center gap-2"><Settings size={16} /> กำหนดโครงสร้างบทบาท (Roles)</div>
        </button>
        <button
          onClick={() => setActiveTab('assign')}
          className={`px-4 py-2 text-sm font-bold rounded-xl transition-colors ${activeTab === 'assign' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'text-slate-500 hover:bg-slate-50 border border-transparent'}`}
        >
          <div className="flex items-center gap-2"><Users size={16} /> มอบหมายบทบาทให้บุคลากร</div>
        </button>
      </div>

      {activeTab === 'roles' && <ManageRoles />}
      {activeTab === 'assign' && <AssignRoles />}
    </div>
  );
}

// ----------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------


function ManageRoles() {
  const [editingRole, setEditingRole] = useState<any>(null);
  const [menuRows, setMenuRows] = useState<Array<{ key: string; label: string; route: string | null; section: string; sort_order: number }>>([]);
  const [allowedKeys, setAllowedKeys] = useState<Set<string>>(new Set());
  
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase.from('menu_items').select('key,label,route,section,sort_order').eq('active', true).order('sort_order')
      .then(({ data }) => setMenuRows(data || []));
  }, []);

  const handleEditRole = async (role: any) => {
    setEditingRole(role);
    setAllowedKeys(new Set());
    if (!isSupabaseConfigured || !supabase) return;

    const { data } = await supabase
      .from('role_menu_permissions')
      .select('menu_key,allowed')
      .eq('role', role.code)
      .eq('allowed', true);
    setAllowedKeys(new Set((data || []).map(row => row.menu_key)));
  };
  
  const handleCloseModal = () => {
    setEditingRole(null);
  };

  const toggleAllowed = (key: string) => {
    setAllowedKeys(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSaveModal = async () => {
    if (!editingRole) return;
    if (!isSupabaseConfigured || !supabase) {
      Swal.fire('ไม่พบการเชื่อมต่อ Supabase', 'กรุณาตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY ก่อน', 'error');
      return;
    }

    if (editingRole.code === 'admin') {
      Swal.fire('บทบาทผู้ดูแลระบบ', 'แอดมินหลักเข้าถึงเมนูและข้อมูลทั้งหมดได้โดยอัตโนมัติ', 'info');
      setEditingRole(null);
      return;
    }

    const { error: clearError } = await supabase
      .from('role_menu_permissions')
      .update({ allowed: false })
      .eq('role', editingRole.code);
    if (clearError) {
      Swal.fire('บันทึกไม่สำเร็จ', clearError.message, 'error');
      return;
    }

    if (allowedKeys.size > 0) {
      const permissions = Array.from(allowedKeys).map(menu_key => ({
        role: editingRole.code,
        menu_key,
        allowed: true
      }));
      const { error } = await supabase
        .from('role_menu_permissions')
        .upsert(permissions, { onConflict: 'role,menu_key' });
      if (error) {
        Swal.fire('บันทึกไม่สำเร็จ', error.message, 'error');
        return;
      }
    }

    await Swal.fire('สำเร็จ', 'บันทึกสิทธิ์การใช้งานลง Supabase เรียบร้อยแล้ว', 'success');
    setEditingRole(null);
  };

  return (
    <div className="space-y-6">
      {editingRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="text-xl font-bold text-slate-800">ตั้งค่าสิทธิ์การใช้งาน: {editingRole?.name}</h3>
                <p className="text-sm text-slate-500 mt-1">กำหนดสิทธิ์การเข้าถึงและการจัดการข้อมูลในแต่ละเมนู</p>
              </div>
              <button onClick={handleCloseModal} className="text-slate-400 hover:bg-slate-200 p-2 rounded-full">✕</button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <div className="overflow-x-auto"><div className="space-y-4 min-w-[600px]">
                <div className="grid grid-cols-12 gap-4 pb-2 border-b-2 border-slate-200 font-bold text-slate-700 text-sm">
                  <div className="col-span-4">เมนูในระบบ</div>
                  <div className="col-span-4">กลุ่มเมนู</div>
                  <div className="col-span-4 text-center">อนุญาตให้เข้าถึง</div>
                </div>
                {editingRole?.code === 'admin' ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800">
                    แอดมินหลักเข้าถึงทุกเมนูและข้อมูลได้เสมอ ไม่สามารถปิดสิทธิ์ได้
                  </div>
                ) : menuRows.map(menu => (
                  <div key={menu.key} className="grid grid-cols-12 gap-4 items-center border-b border-slate-100 py-3">
                    <div className="col-span-4 font-bold text-slate-800">{menu.label}</div>
                    <div className="col-span-4 text-sm text-slate-500">{menu.section || '-'}</div>
                    <div className="col-span-4 flex justify-center">
                      <input
                        type="checkbox"
                        checked={allowedKeys.has(menu.key)}
                        onChange={() => toggleAllowed(menu.key)}
                        className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div></div>
            <div className="p-6 border-t border-slate-200 flex justify-end gap-3 bg-slate-50">
              <Button variant="outline" onClick={handleCloseModal}>ยกเลิก</Button>
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={handleSaveModal}>บันทึกสิทธิ์การใช้งาน</Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center">
        <h3 className="text-lg font-bold text-slate-700">โครงสร้างบทบาทในระบบ</h3>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SYSTEM_ROLES.map((role) => (
          <div key={role.id} className="border border-slate-200 rounded-xl p-5 hover:shadow-md transition-shadow bg-white flex flex-col">
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className={role.isSystem ? 'text-rose-500' : 'text-blue-500'} size={24} />
                <h4 className="font-bold text-slate-800">{role.name}</h4>
              </div>
              {role.isSystem && (
                <span className="bg-slate-100 text-slate-500 text-[10px] font-bold px-2 py-1 rounded-md uppercase">System Default</span>
              )}
            </div>
            <p className="text-sm text-slate-500 mb-6 flex-1">{role.description}</p>
            <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
              <Button 
                variant="outline" 
                size="sm" 
                className="text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border-slate-200"
                onClick={() => handleEditRole(role)}
              >
                <Key size={14} className="mr-1.5" /> จัดการสิทธิ์
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


function AssignRoles() {
  const [searchTerm, setSearchTerm] = useState('');
  const [profiles, setProfiles] = useState<Array<{ id: string; name: string; department: string; role: 'admin' | 'teacher' | 'student' | 'parent' }>>([]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase.from('profiles').select('id,name,department,role').order('name')
      .then(({ data }) => setProfiles((data || []).map(row => ({
        id: row.id,
        name: row.name || '-',
        department: row.department || '-',
        role: row.role
      }))));
  }, []);

  const updateProfileRole = async (profileId: string, role: 'admin' | 'teacher' | 'student' | 'parent') => {
    if (!isSupabaseConfigured || !supabase) return;
    const { error } = await supabase.from('profiles').update({ role }).eq('id', profileId);
    if (error) {
      Swal.fire('เปลี่ยนบทบาทไม่สำเร็จ', error.message, 'error');
      return;
    }
    setProfiles(current => current.map(profile => profile.id === profileId ? { ...profile, role } : profile));
    Swal.fire('สำเร็จ', 'เปลี่ยนบทบาทผู้ใช้เรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-bold text-slate-700">มอบหมายบทบาทให้บุคลากร</h3>
      </div>
      
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <Input placeholder="ค้นหาชื่อผู้ใช้..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 bg-slate-50" />
        </div>
        <div className="flex items-center gap-2 min-w-[200px]">
          <Filter className="text-slate-400" size={20} />
          <select className="flex h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-700">
            <option value="ทั้งหมด">บทบาท (ทั้งหมด)</option>
            {SYSTEM_ROLES.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm text-left text-slate-600">
          <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-bold">ชื่อ-นามสกุล บุคลากร</th>
              <th className="px-6 py-4 font-bold">กลุ่มสาระ/ฝ่าย</th>
              <th className="px-6 py-4 font-bold">บทบาทในระบบ</th>
              <th className="px-6 py-4 font-bold text-right">เปลี่ยนบทบาท</th>
            </tr>
          </thead>
          <tbody>
            {profiles
              .filter(profile => profile.name.toLowerCase().includes(searchTerm.toLowerCase()))
              .map((profile) => (
              <tr key={profile.id} className="bg-white border-b border-slate-100">
                <td className="px-6 py-4 font-medium text-slate-900">{profile.name}</td>
                <td className="px-6 py-4">{profile.department}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded-md text-xs font-bold ${
                    profile.role === 'admin' ? 'bg-amber-100 text-amber-800' :
                    profile.role === 'teacher' ? 'bg-blue-100 text-blue-800' :
                    profile.role === 'student' ? 'bg-emerald-100 text-emerald-800' :
                    'bg-violet-100 text-violet-800'
                  }`}>
                    {SYSTEM_ROLES.find(role => role.code === profile.role)?.name || profile.role}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <select
                    value={profile.role}
                    onChange={(event) => updateProfileRole(profile.id, event.target.value as 'admin' | 'teacher' | 'student' | 'parent')}
                    className="p-1.5 border border-slate-200 rounded-md text-sm bg-slate-50 outline-none focus:border-emerald-500"
                  >
                    {SYSTEM_ROLES.map(role => (
                      <option key={role.id} value={role.code}>{role.name}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
