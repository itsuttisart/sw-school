import { useSyncExternalStore } from 'react';
import { getSchoolData, subscribeSchoolData } from '@/lib/schoolStore';

export function useSchoolData() {
  return useSyncExternalStore(subscribeSchoolData, getSchoolData, getSchoolData);
}
