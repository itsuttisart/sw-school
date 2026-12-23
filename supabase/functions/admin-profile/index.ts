import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.120.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { status: 200, headers: corsHeaders });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authorization = req.headers.get('Authorization') ?? '';

    const caller = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: callerData, error: callerError } = await caller.auth.getUser();
    if (callerError || !callerData.user) {
      return new Response(JSON.stringify({ error: 'Unauthenticated' }), { status: 401, headers: corsHeaders });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: callerProfile } = await admin
      .from('profiles')
      .select('role')
      .eq('id', callerData.user.id)
      .single();
    if (callerProfile?.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: corsHeaders });
    }

    const body = await req.json();
    const action = body.action as 'create' | 'update' | 'delete';

    if (action === 'update') {
      const userId = String(body.id || '');
      const identifier = String(body.identifier || '').trim().toLowerCase();
      if (!userId || !identifier) {
        return new Response(JSON.stringify({ error: 'Missing id or identifier' }), { status: 400, headers: corsHeaders });
      }
      const aliasEmail = identifier.includes('@')
        ? identifier
        : `alias-${Array.from(new TextEncoder().encode(identifier)).map(byte => byte.toString(16).padStart(2, '0')).join('')}@login.sw-school.invalid`;
      const authUpdate: Record<string, unknown> = { email: aliasEmail, email_confirm: true };
      if (body.password) authUpdate.password = String(body.password);
      if (body.name) authUpdate.user_metadata = { name: body.name, identifier };
      const { error: authError } = await admin.auth.admin.updateUserById(userId, authUpdate);
      if (authError) throw authError;

      const profile = {
        id: userId,
        role: body.role,
        custom_role_id: body.customRoleId || null,
        name: String(body.name || ''),
        username: body.role === 'admin' ? identifier : null,
        phone: body.phone || null,
        email: body.email || null,
        student_id: body.role === 'student' ? identifier : null,
        teacher_id: body.role === 'teacher' ? body.teacherId || null : null,
        student_number: body.studentNumber || null,
        student_type: body.studentType || null,
        class_name: body.className || null,
        religion_class_name: body.religionClassName || null,
        prefix: body.prefix || null,
        first_name: body.firstName || null,
        last_name: body.lastName || null,
        nickname: body.nickname || null,
        education_level: body.educationLevel || null,
        class_full_name: body.classFullName || null,
        nationality: body.nationality || null,
        ethnicity: body.ethnicity || null,
        religion: body.religion || null,
        blood_type: body.bloodType || null,
        province_code: body.provinceCode || null,
        advisory_class: body.advisoryClass || null,
        department: body.department || null,
        position: body.position || null,
        name_en: body.nameEn || null,
        last_name_en: body.lastNameEn || null,
        national_id: body.nationalId || null,
        birth_date: body.birthDate || null,
        house_no: body.houseNo || null,
        moo: body.moo || null,
        soi: body.soi || null,
        street: body.street || null,
        postal_code: body.postalCode || null,
        card_id: body.cardId || null,
        reference_id: body.referenceId || null,
        show_mobile_phone: body.showMobilePhone ?? true,
        show_email: body.showEmail ?? true,
        relationship: body.relationship || null,
        status: body.status || null,
        address: body.address || null,
        province: body.province || null,
        district: body.district || null,
        subdistrict: body.subdistrict || null,
        address_details: body.addressDetails || null,
      };
      const { error: profileError } = await admin.from('profiles').upsert(profile);
      if (profileError) throw profileError;
      return new Response(JSON.stringify({ ok: true, id: userId }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (action === 'delete') {
      const userId = String(body.id || '');
      if (!userId) return new Response(JSON.stringify({ error: 'Missing id' }), { status: 400, headers: corsHeaders });
      await admin.from('profiles').delete().eq('id', userId);
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    if (action !== 'create') {
      return new Response(JSON.stringify({ error: 'Invalid action' }), { status: 400, headers: corsHeaders });
    }

    const role = body.role as 'admin' | 'teacher' | 'student' | 'parent';
    const identifier = String(body.identifier || '').trim().toLowerCase();
    const password = String(body.password || '').trim();
    if (!identifier || !password || !['admin', 'teacher', 'student', 'parent'].includes(role)) {
      return new Response(JSON.stringify({ error: 'Invalid profile data' }), { status: 400, headers: corsHeaders });
    }

    const aliasEmail = identifier.includes('@')
      ? identifier
      : `alias-${Array.from(new TextEncoder().encode(identifier)).map(byte => byte.toString(16).padStart(2, '0')).join('')}@login.sw-school.invalid`;

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: aliasEmail,
      password,
      email_confirm: true,
      user_metadata: { name: body.name || '', identifier },
    });
    if (createError) throw createError;

    const profile = {
      id: created.user!.id,
      role,
      custom_role_id: body.customRoleId || null,
      name: String(body.name || ''),
      username: role === 'admin' ? identifier : null,
      phone: body.phone || null,
      email: body.email || null,
      student_id: role === 'student' ? identifier : null,
      teacher_id: role === 'teacher' ? body.teacherId || null : null,
      student_number: body.studentNumber || null,
      student_type: body.studentType || null,
      class_name: body.className || null,
      religion_class_name: body.religionClassName || null,
      prefix: body.prefix || null,
      first_name: body.firstName || null,
      last_name: body.lastName || null,
      name_en: body.nameEn || null,
      last_name_en: body.lastNameEn || null,
      nickname: body.nickname || null,
      education_level: body.educationLevel || null,
      class_full_name: body.classFullName || null,
      nationality: body.nationality || null,
      ethnicity: body.ethnicity || null,
      religion: body.religion || null,
      blood_type: body.bloodType || null,
      province_code: body.provinceCode || null,
      advisory_class: body.advisoryClass || null,
      department: body.department || null,
      position: body.position || null,
      relationship: body.relationship || null,
      status: body.status || null,
      national_id: body.nationalId || null,
      birth_date: body.birthDate || null,
      house_no: body.houseNo || null,
      moo: body.moo || null,
      soi: body.soi || null,
      street: body.street || null,
      postal_code: body.postalCode || null,
      card_id: body.cardId || null,
      reference_id: body.referenceId || null,
      show_mobile_phone: body.showMobilePhone ?? true,
      show_email: body.showEmail ?? true,
      address: body.address || null,
      province: body.province || null,
      district: body.district || null,
      subdistrict: body.subdistrict || null,
      address_details: body.addressDetails || null,
    };

    const { error: profileError } = await admin.from('profiles').upsert(profile);
    if (profileError) {
      await admin.auth.admin.deleteUser(created.user!.id);
      throw profileError;
    }

    return new Response(JSON.stringify({ ok: true, id: created.user!.id }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
