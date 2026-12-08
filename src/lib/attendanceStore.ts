import { readLocalData, writeLocalData } from '@/lib/localData';
import { useSyncExternalStore } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'leave' | 'pending';
export type AttendanceRecord = { id: string; studentId: string; date: string; status: AttendanceStatus; arrival?: string; departure?: string; source: 'daily' | 'subject'; subjectId?: string };
const STORAGE_KEY = 'sw-school:attendance-records';
const listeners = new Set<() => void>();
let snapshot = readLocalData<AttendanceRecord[]>(STORAGE_KEY, []);

function publish(records: AttendanceRecord[]) {
  snapshot = records;
  if (!writeLocalData(STORAGE_KEY, records)) return false;
  listeners.forEach(listener => listener());
  return true;
}

export function getAttendanceRecords() {
  return snapshot;
}

export function subscribeAttendance(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function recordAttendance(records: Omit<AttendanceRecord, 'id'>[]) {
  const keys = new Set(records.map(record => `${record.date}:${record.studentId}:${record.source}:${record.subjectId || ''}`));
  const retained = snapshot.filter(record => !keys.has(`${record.date}:${record.studentId}:${record.source}:${record.subjectId || ''}`));
  const next = [...retained, ...records.map(record => ({ ...record, id: crypto.randomUUID() }))];
  const published = publish(next);

  if (isSupabaseConfigured && supabase) {
    const rows = records.map(record => ({
      student_id: record.studentId,
      attendance_date: record.date,
      status: record.status,
      source: record.source,
      subject_id: record.subjectId || null,
      arrival_time: record.arrival || null,
      departure_time: record.departure || null
    }));
    const uniqueKeys = new Set(rows.map(row => `${row.source}:${row.student_id}:${row.attendance_date}:${row.subject_id || ''}`));
    Promise.all(Array.from(uniqueKeys).map(async key => {
      const [source, studentId, date, subjectId] = key.split(':');
      let query = supabase
        .from('attendance_records')
        .delete()
        .eq('student_id', studentId)
        .eq('attendance_date', date)
        .eq('source', source);
      if (source === 'subject') query = query.eq('subject_id', subjectId);
      await query;
    })).then(async () => {
      const { error } = await supabase.from('attendance_records').insert(rows);
      if (!error) syncAttendanceFromSupabase().catch(() => undefined);
    });
  }

  return published;
}

export async function syncAttendanceFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return false;
  const { data, error } = await supabase
    .from('attendance_records')
    .select('*')
    .order('attendance_date', { ascending: false });
  if (error) throw error;

  const records: AttendanceRecord[] = (data || []).map(record => ({
    id: record.id,
    studentId: record.student_id,
    date: record.attendance_date,
    status: record.status,
    arrival: record.arrival_time || undefined,
    departure: record.departure_time || undefined,
    source: record.source,
    subjectId: record.subject_id || undefined
  }));
  publish(records);
  return true;
}

export function useAttendanceSnapshot() {
  return useSyncExternalStore(subscribeAttendance, getAttendanceRecords, getAttendanceRecords);
}

window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY) {
    snapshot = readLocalData(STORAGE_KEY, []);
    listeners.forEach(listener => listener());
  }
});
