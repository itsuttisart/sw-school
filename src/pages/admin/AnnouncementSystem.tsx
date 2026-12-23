import React, { FormEvent, useEffect, useState } from 'react';
import { Bell, Edit, Eye, Megaphone, Plus, Save, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useMenuPermission } from '@/lib/menuPermissions';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';
import Swal from 'sweetalert2';

type Audience = 'student' | 'parent' | 'teacher';
type Announcement = {
  id: string;
  title: string;
  content: string;
  audience_roles: Audience[];
  published: boolean;
  published_at: string | null;
  created_at: string;
};

const audienceLabels: Record<Audience, string> = {
  student: 'นักเรียน',
  parent: 'ผู้ปกครอง',
  teacher: 'ครู/บุคลากร',
};

export function AdminAnnouncementSystem() {
  const permission = useMenuPermission('announcements');
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [audiences, setAudiences] = useState<Audience[]>(['student', 'parent', 'teacher']);

  useEffect(() => {
    const loadAnnouncements = async () => {
      if (!isSupabaseConfigured || !supabase) {
        setIsLoading(false);
        return;
      }
      const { data, error } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
      if (error) {
        Swal.fire('โหลดประกาศไม่สำเร็จ', error.message, 'error');
        setIsLoading(false);
        return;
      }
      setAnnouncements((data || []) as Announcement[]);
      setIsLoading(false);
    };
    void loadAnnouncements();
  }, []);

  const resetForm = () => {
    setEditing(null);
    setIsCreating(false);
    setTitle('');
    setContent('');
    setAudiences(['student', 'parent', 'teacher']);
  };

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setContent('');
    setAudiences(['student', 'parent', 'teacher']);
    setIsCreating(true);
  };

  const openEdit = (announcement: Announcement) => {
    setEditing(announcement);
    setTitle(announcement.title);
    setContent(announcement.content);
    setAudiences(announcement.audience_roles);
    setIsCreating(true);
  };

  const saveAnnouncement = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) {
      Swal.fire('บันทึกไม่สำเร็จ', 'ยังไม่ได้เชื่อมต่อ Supabase', 'error');
      return;
    }
    const payload = {
      title: title.trim(),
      content: content.trim(),
      audience_roles: audiences,
      published: audiences.length > 0,
      published_at: audiences.length > 0 ? editing?.published_at || new Date().toISOString() : null,
    };
    const result = editing
      ? await supabase.from('announcements').update(payload).eq('id', editing.id).select('*').single()
      : await supabase.from('announcements').insert(payload).select('*').single();
    if (result.error) {
      Swal.fire('บันทึกประกาศไม่สำเร็จ', result.error.message, 'error');
      return;
    }
    const saved = result.data as Announcement;
    setAnnouncements(current => editing
      ? current.map(item => item.id === saved.id ? saved : item)
      : [saved, ...current]);
    resetForm();
    Swal.fire({ title: 'บันทึกประกาศแล้ว', icon: 'success', timer: 1300, showConfirmButton: false });
  };

  const deleteAnnouncement = async (announcement: Announcement) => {
    const result = await Swal.fire({
      title: `ลบประกาศ “${announcement.title}”?`,
      text: 'การลบนี้ไม่สามารถยกเลิกได้',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบประกาศ',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#e11d48',
    });
    if (!result.isConfirmed || !supabase) return;
    const { error } = await supabase.from('announcements').delete().eq('id', announcement.id);
    if (error) {
      Swal.fire('ลบประกาศไม่สำเร็จ', error.message, 'error');
      return;
    }
    setAnnouncements(current => current.filter(item => item.id !== announcement.id));
  };

  const viewAnnouncement = (announcement: Announcement) => {
    Swal.fire({
      title: announcement.title,
      text: announcement.content,
      confirmButtonText: 'ปิด',
      width: 640,
    });
  };

  if (isCreating) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
        <div className="mb-8 flex items-center justify-between border-b border-slate-100 pb-6">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-800">
              {editing ? <Edit className="text-fuchsia-500" /> : <Plus className="text-fuchsia-500" />}
              {editing ? 'แก้ไขประกาศ' : 'สร้างประกาศใหม่'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">กำหนดเนื้อหาและกลุ่มผู้ชมของประกาศ</p>
          </div>
          <Button type="button" variant="ghost" onClick={resetForm} aria-label="ปิด"><X size={20} /></Button>
        </div>

        <form onSubmit={saveAnnouncement} className="max-w-2xl space-y-6">
          <label className="block text-sm font-bold text-slate-700">
            หัวข้อประกาศ
            <Input required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} placeholder="หัวข้อข่าวสาร" className="mt-2" />
          </label>
          <label className="block text-sm font-bold text-slate-700">
            เนื้อหาประกาศ
            <textarea required maxLength={10000} value={content} onChange={event => setContent(event.target.value)} className="mt-2 h-36 w-full rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm focus:outline-none focus:ring-2 focus:ring-fuchsia-500" placeholder="รายละเอียดข่าวสาร..." />
          </label>

          <fieldset>
            <legend className="mb-3 text-sm font-bold text-slate-700">กลุ่มเป้าหมาย</legend>
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              {(Object.keys(audienceLabels) as Audience[]).map(audience => (
                <label key={audience} className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={audiences.includes(audience)}
                    onChange={event => setAudiences(current => event.target.checked
                      ? [...current, audience]
                      : current.filter(item => item !== audience))}
                    className="h-5 w-5 rounded text-fuchsia-600 focus:ring-fuchsia-500"
                  />
                  <span className="font-medium text-slate-700">{audienceLabels[audience]}</span>
                </label>
              ))}
            </div>
            <p className="mt-2 flex items-center gap-1 text-xs text-slate-500"><Bell size={12} />ไม่เลือกผู้ชมจะบันทึกเป็นฉบับร่าง</p>
          </fieldset>

          <div className="flex gap-3">
            <Button type="submit" disabled={editing ? !permission.canUpdate : !permission.canCreate} className="bg-fuchsia-600 text-white hover:bg-fuchsia-700">
              <Save size={18} className="mr-2" />{audiences.length ? 'เผยแพร่' : 'บันทึกฉบับร่าง'}
            </Button>
            <Button type="button" variant="outline" onClick={resetForm}>ยกเลิก</Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <section className="min-h-[70vh] rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
      <header className="mb-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold text-slate-800"><Megaphone className="text-fuchsia-500" />ระบบประกาศข่าวสาร</h2>
          <p className="mt-1 text-sm text-slate-500">จัดการประกาศที่บันทึกในระบบและกลุ่มผู้ชม</p>
        </div>
        {permission.canCreate && <Button onClick={openCreate} className="w-full bg-fuchsia-600 text-white hover:bg-fuchsia-700 md:w-auto"><Plus size={18} className="mr-2" />สร้างประกาศใหม่</Button>}
      </header>

      {!isSupabaseConfigured && <p role="alert" className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">ต้องเชื่อมต่อ Supabase ก่อนจึงจะจัดการประกาศได้</p>}
      {isLoading ? <p className="py-10 text-center text-sm text-slate-500">กำลังโหลดประกาศ...</p> : (
        <div className="space-y-4">
          {announcements.map(announcement => (
            <article key={announcement.id} className="rounded-2xl border border-slate-200 p-5 shadow-sm transition-colors hover:border-fuchsia-200">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-slate-800">{announcement.title}</h3>
                  <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm text-slate-600">{announcement.content}</p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${announcement.published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                  {announcement.published ? 'เผยแพร่แล้ว' : 'ฉบับร่าง'}
                </span>
              </div>
              <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-100 pt-4 md:flex-row md:items-center">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>กลุ่มเป้าหมาย:</span>
                  {announcement.audience_roles.map(audience => <span key={audience} className="rounded-md bg-fuchsia-50 px-2 py-0.5 font-bold text-fuchsia-700">{audienceLabels[audience]}</span>)}
                  <span>· {new Date(announcement.created_at).toLocaleDateString('th-TH')}</span>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => viewAnnouncement(announcement)}><Eye size={14} className="mr-1" />ดู</Button>
                  {permission.canUpdate && <Button type="button" variant="outline" size="sm" onClick={() => openEdit(announcement)} className="border-blue-100 text-blue-600 hover:bg-blue-50"><Edit size={14} className="mr-1" />แก้ไข</Button>}
                  {permission.canDelete && <Button type="button" variant="outline" size="sm" onClick={() => void deleteAnnouncement(announcement)} className="border-rose-100 text-rose-600 hover:bg-rose-50"><Trash2 size={14} className="mr-1" />ลบ</Button>}
                </div>
              </div>
            </article>
          ))}
          {announcements.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">ยังไม่มีประกาศ</p>}
        </div>
      )}
    </section>
  );
}
