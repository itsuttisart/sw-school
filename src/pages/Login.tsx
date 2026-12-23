import React, { useState } from 'react';
import { User } from '@/lib/types';
import { getProfiledUser, verifyUserPassword } from '@/lib/authStore';
import { useSchoolData } from '@/lib/useSchoolData';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import Swal from 'sweetalert2';
import { Eye, EyeOff, GraduationCap, Sparkles } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

export function Login({ onLogin }: { onLogin: (u: User) => void }) {
  const { users } = useSchoolData();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      if (isSupabaseConfigured && supabase) {
        const normalizedIdentifier = identifier.trim().toLowerCase();
        const utf8 = new TextEncoder().encode(normalizedIdentifier);
        const aliasEmail = `alias-${Array.from(utf8).map(byte => byte.toString(16).padStart(2, '0')).join('')}@login.sw-school.invalid`;
        const loginEmail = normalizedIdentifier.includes('@') ? normalizedIdentifier : aliasEmail;
        const { data, error } = await supabase.auth.signInWithPassword({
          email: loginEmail,
          password
        });

        if (!error) {
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', data.user.id)
            .single();

          if (!profileError && profile) {
            const supabaseUser: User = {
              id: profile.id,
              name: profile.name || profile.username || identifier,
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
              province: profile.province || undefined,
              district: profile.district || undefined,
              subdistrict: profile.subdistrict || undefined,
              address: profile.address || undefined,
              addressDetails: profile.address_details || undefined,
              avatar: profile.avatar_url || undefined
            };

            Swal.fire({
              icon: 'success',
              title: 'เข้าสู่ระบบสำเร็จ',
              text: `ยินดีต้อนรับ ${supabaseUser.name}`,
              timer: 1500,
              showConfirmButton: false
            }).then(() => {
              onLogin(supabaseUser);
            });
            return;
          }
        }
        Swal.fire({
          icon: 'error',
          title: 'เข้าสู่ระบบไม่สำเร็จ',
          text: 'ไม่พบบัญชีผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
          confirmButtonColor: '#10b981'
        });
        return;
      }

      const user = users.find(u => {
        const profile = getProfiledUser(u);
        const matchIdentifier =
          (u.role === 'admin' && u.username === identifier) ||
          (u.role === 'teacher' && profile.phone === identifier) ||
          (u.role === 'parent' && profile.phone === identifier) ||
          (u.role === 'student' && u.studentId === identifier);

        return matchIdentifier;
      });

      if (user && await verifyUserPassword(user.id, password)) {
        Swal.fire({
          icon: 'success',
          title: 'เข้าสู่ระบบสำเร็จ',
          text: `ยินดีต้อนรับ ${user.name}`,
          timer: 1500,
          showConfirmButton: false
        }).then(() => {
          onLogin(user);
        });
      } else {
        Swal.fire({
          icon: 'error',
          title: 'เข้าสู่ระบบล้มเหลว',
          text: 'ข้อมูลการเข้าสู่ระบบไม่ถูกต้อง โปรดลองอีกครั้ง',
          confirmButtonColor: '#10b981'
        });
      }
    } catch {
      Swal.fire('เข้าสู่ระบบไม่ได้', 'พื้นที่จัดเก็บข้อมูลของเบราว์เซอร์ไม่พร้อมใช้งาน', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative isolate flex h-dvh w-full items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-50 via-cyan-50 to-indigo-100 px-4 py-4 font-sans sm:py-6">
      <div aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-emerald-300/40 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-indigo-300/40 blur-3xl" />
      <div className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-white/80 bg-white/90 p-6 shadow-2xl shadow-indigo-900/10 backdrop-blur-xl sm:p-8">
        <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-r from-emerald-400 via-cyan-400 to-indigo-500" />
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="relative mb-4 flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xl shadow-emerald-500/30">
            <GraduationCap size={38} strokeWidth={2.2} />
            <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-amber-400 text-amber-950 shadow-md">
              <Sparkles size={14} />
            </span>
          </div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-emerald-600">School management system</p>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900">SW-SCHOOL</h2>
          <p className="mt-2 max-w-xs text-sm font-medium leading-relaxed text-slate-500">ยินดีต้อนรับเข้าสู่ระบบ<br className="sm:hidden" /> จัดการข้อมูลสถานศึกษา</p>
        </div>
        
        <form onSubmit={handleLogin} className="w-full space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">บัญชีผู้ใช้งาน</label>
            <Input 
              placeholder="Username / เบอร์โทรศัพท์ / รหัสนักเรียน" 
              value={identifier}
              onChange={e => setIdentifier(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">รหัสผ่าน</label>
            <div className="relative">
              <Input 
                type={showPassword ? "text" : "password"} 
                placeholder="รหัสผ่าน" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="pr-10"
              />
              <button 
                type="button"
                aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          
          <div className="pt-4">
            <Button type="submit" disabled={isSubmitting} className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/25 hover:from-emerald-600 hover:to-teal-700" size="lg">
              เข้าสู่ระบบ
            </Button>
          </div>
        </form>
        
      </div>
    </div>
  );
}
