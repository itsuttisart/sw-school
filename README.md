# SW-SCHOOL

ระบบบริหารจัดการสถานศึกษาแบบ SPA สำหรับใช้งานในหน้าจอ desktop และ mobile

## โครงสร้างโปรเจ็กต์

- Vite + React + TypeScript
- Tailwind CSS
- PWA support
- GitHub Pages deployment

## ข้อกำหนดเบื้องต้น

- Node.js 18+ หรือ 20+
- npm

## รันโปรเจ็กต์แบบ local

1. ติดตั้ง dependency
   ```bash
   npm install
   ```

2. รัน dev server
   ```bash
   npm run dev -- --host 0.0.0.0
   ```

3. เปิดเว็บในเบราว์เซอร์
   ```text
   http://localhost:3000/
   ```

## Build สำหรับ production

```bash
npm run build
```

ไฟล์ build จะถูกสร้างที่โฟลเดอร์ `dist/`

## Deploy ไปยัง GitHub Pages

โปรเจ็กต์นี้มี workflow ที่พร้อม deploy แล้วที่:

- [.github/workflows/deploy.yml](.github/workflows/deploy.yml)

### ขั้นตอน

1. ตรวจสอบ repo ของคุณว่าอยู่ใน branch `main`
2. Push code ขึ้น GitHub
3. เข้าไปที่ Repository → Settings → Pages
4. เลือก Source เป็น `GitHub Actions`
5. รอ workflow ทำงานและ deploy เสร็จ

### URL ที่คาดว่าจะได้

```text
https://<username>.github.io/sw-school/
```

ถ้า repo name เป็น `sw-school` ตามค่าใน config จะ deploy ที่ path `/sw-school/`

## หมายเหตุด้าน deployment

- base path ใน [vite.config.ts](vite.config.ts) ถูกตั้งไว้สำหรับ GitHub Pages แล้ว
- PWA manifest และ asset path ถูกกำหนดให้ทำงานกับ repo path ของ GitHub Pages ได้

## เชื่อมต่อ Supabase

1. สร้างโปรเจกต์ Supabase แล้วคัดลอก Project URL และ anon/public key
2. สร้างไฟล์ `.env.local` โดยใช้ `.env.example` เป็นแม่แบบ และกำหนด `VITE_SUPABASE_URL` กับ `VITE_SUPABASE_ANON_KEY`
3. รัน migration ทั้งหมดในโฟลเดอร์ `supabase/migrations` ผ่าน Supabase SQL Editor หรือ Supabase CLI
4. สร้างผู้ใช้งานใน Supabase Auth และกำหนด role/ข้อมูลโปรไฟล์ในตาราง `public.profiles`

แม่แบบนำเข้าข้อมูลนักเรียนมีชีต `Data`, `Province` และ `Title` โดยระบบแปลงปี พ.ศ. ในวันเกิดเป็น ค.ศ. ก่อนบันทึก สำหรับฟิลด์นักเรียนเพิ่มเติมให้รัน migration `20261223140000_student_template_fields.sql` บน Supabase ก่อนนำเข้า

### ตั้งค่าสำหรับ GitHub Pages

ระบบ deploy ผ่าน GitHub Actions ต้องมี Secrets สองค่าใน Repository:

1. เปิด GitHub > Repository > Settings > Secrets and variables > Actions
2. เพิ่ม Secret ชื่อ `VITE_SUPABASE_URL` โดยใช้ค่า Project URL
3. เพิ่ม Secret ชื่อ `VITE_SUPABASE_ANON_KEY` โดยใช้ค่า anon/public/publishable key
4. เปิด Actions และรัน workflow **Deploy sw-school to GitHub Pages** อีกครั้ง

ห้ามใช้หรือใส่ `service_role key` ใน Secrets ชื่อฝั่ง frontend หรือนำไปใช้ในโค้ดเว็บ

Migration `20261208120000_complete_menu_permissions.sql` เพิ่มตารางเมนูและสิทธิ์เมนูสำหรับ Admin, ครู, นักเรียน และผู้ปกครอง

หลังดึงโค้ดรุ่นล่าสุด ให้รัน migration ทั้งหมดตามลำดับเวลา โดยเฉพาะ `20261223150000_role_action_permissions.sql` ซึ่งเพิ่มบทบาทย่อย สิทธิ์ดู/เพิ่ม/แก้ไข/ลบ การลงทะเบียนแยกห้องสามัญ/ศาสนา และขั้นตอนพิจารณาการลา จากนั้น deploy Edge Function `admin-profile` ใหม่เพื่อรองรับข้อมูลบทบาทและห้องศาสนาของนักเรียน

หากต้องการเปิดใช้ตารางเรียนวันเสาร์หรือวันอาทิตย์ ให้รัน migration `20261223170000_allow_weekend_school_days.sql` ด้วย เพราะจะขยายข้อจำกัดวันในตาราง `class_schedules` ให้รองรับทั้ง 7 วัน

ก่อนนำเข้าไฟล์นักเรียนหรือบุคลากร ต้องรัน migration ทั้งหมดที่เกี่ยวข้องกับโปรไฟล์ และ deploy `admin-profile` รุ่นล่าสุดก่อน โดยบทบาทและตำแหน่งในไฟล์บุคลากรต้องมีอยู่ในเมนูจัดการบทบาทและตำแหน่งบุคลากรของระบบ ชื่อในไฟล์ไม่จำเป็นต้องตรงตัวพิมพ์เล็ก/ใหญ่หรือเว้นวรรค แต่ค่าที่ไม่มีในระบบจะแสดงชื่อแถวและค่าที่ต้องตั้งเพิ่ม

ก่อนใช้งาน ให้ผู้ดูแลกำหนดบทบาทครู/นักเรียน/ผู้ปกครองและสิทธิ์เมนู เพิ่มตำแหน่งบุคลากร กำหนดห้องสามัญและห้องศาสนาของนักเรียน รวมถึงเลือกบัญชีหัวหน้าฝ่ายบุคลากร ผู้อนุมัติ และวันเรียนในหน้าตั้งค่าระบบ

### การตั้งค่าแอดมินหลักก่อนใช้งานครั้งแรก

การตั้งค่าเริ่มต้นมี 3 ขั้นตอน:

1. **รัน migration ทั้งหมด**
   - เปิด Supabase Dashboard > SQL Editor
   - รันไฟล์ `20261207120000_initial_school_schema.sql`
   - รันต่อด้วย `20261208120000_complete_menu_permissions.sql`
   - รันสุดท้ายด้วย `20261208130000_admin_and_class_integrations.sql`

2. **สร้างบัญชีแอดมินหลักใน Supabase Auth**
   - เปิด Authentication > Users > Add user
   - ระบบ Login ค้นหาผู้ใช้ด้วยชื่อบัญชีและแปลงเป็นอีเมลภายในอัตโนมัติ
   - สำหรับบัญชีชื่อ `admin` ให้เพิ่มอีเมลผู้ใช้เป็น `alias-61646d696e@login.sw-school.invalid`
   - ตั้งรหัสผ่านที่ต้องการสำหรับบัญชีแอดมิน
   - ปิดข้อกำหนดยืนยันอีเมลสำหรับโดเมนภายใน หรือยืนยันอีเมลที่สร้างแล้ว

   - Email ที่แนะนำคือ `alias-61646d696e@login.sw-school.invalid`
   - ผู้ใช้สามารถกรอกบัญชีเป็น `admin` หรือกรอกอีเมลเต็มดังข้างต้นก็ได้

3. **กำหนดบทบาทแอดมินในตารางโปรไฟล์**
   - เปิด Table Editor > profiles
   - ตรวจสอบแถวที่มี email เท่ากับ `alias-61646d696e@login.sw-school.invalid`
   - ตั้งค่า `role` เป็น `admin`
   - ตั้งค่า `username` เป็น `admin`
   - หรือรัน SQL:

```sql
update public.profiles
set role = 'admin', username = 'admin'
where email = 'alias-61646d696e@login.sw-school.invalid';
```

เมื่อเข้าสู่ระบบแอดมินครั้งแรก ให้เปิดเมนู **ตั้งค่าระบบ > จัดการสิทธิ์/บทบาท** แล้วกำหนดเมนูให้ครู นักเรียน และผู้ปกครองแต่ละบทบาท

### ตั้งค่าการเพิ่มและลบบัญชีผ่านแอดมิน

1. รัน migration ใหม่ตามลำดับเวลา รวมถึง `20261222120000_admin_profile_crud.sql` และ `20261223140000_student_template_fields.sql`
2. ติดตั้ง Supabase CLI และล็อกอินโปรเจกต์:

```bash
supabase login
supabase link --project-ref <project-ref>
```

3. ตั้ง secret `SUPABASE_ANON_KEY` สำหรับ Edge Function (ซึ่ง Supabase จะมีโดยอัตโนมัติใน deployment ส่วนใหญ่):

```bash
supabase secrets set SUPABASE_ANON_KEY=<anon-key>
```

4. Deploy Edge Function:

```bash
supabase functions deploy admin-profile --no-verify-jwt
```

การตั้งค่า `verify_jwt = false` ใน `supabase/config.toml` ช่วยให้ gateway ส่งคำขอ CORS preflight (`OPTIONS`) มาถึงฟังก์ชันได้ โดยฟังก์ชันยังตรวจ JWT และ role แอดมินเองก่อนทำรายการจริง Edge Function ใช้ `SUPABASE_SERVICE_ROLE_KEY` บนฝั่ง server เท่านั้น และต้องไม่ใส่ service-role key ในไฟล์ `.env.local` หรือ GitHub Secrets ของตัวแปร `VITE_*`

เมื่อเพิ่มครู ผู้ปกครอง หรือนักเรียนผ่านหน้าจัดการ ระบบจะสร้างบัญชีใน Supabase Auth พร้อมแถว `public.profiles` และกำหนดรหัสผ่านเริ่มต้นที่แอดมินตั้งผ่านหน้าเว็บ การแก้ไขจะอัปเดตโปรไฟล์ และการลบจะลบทั้ง Auth และโปรไฟล์ หลังอัปเดต Edge Function ให้ deploy `admin-profile` ใหม่ด้วย

## ปัญหาที่พบและแก้ไขแล้ว

- Vite dependency corruption
- Popup ไม่แสดงตามเงื่อนไข role/time
- Logout บน mobile ไม่เห็น
- Responsive mobile layout improvement

## สคริปต์ที่ใช้

```bash
npm run dev
npm run build
npm run preview
```

## บทสรุป

หากต้องการ deploy จาก GitHub ให้ทำแค่:

```bash
git add .
git commit -m "Deploy SW-SCHOOL"
git push origin main
```

แล้ว GitHub Actions จะทำการ build และ deploy ให้เองโดยอัตโนมัติ
