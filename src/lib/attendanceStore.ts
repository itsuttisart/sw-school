import { readLocalData, writeLocalData } from '@/lib/localData';
import { useSyncExternalStore } from 'react';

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
  return publish([...retained, ...records.map(record => ({ ...record, id: crypto.randomUUID() }))]);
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
