import AsyncStorage from '@react-native-async-storage/async-storage';
import { Visit } from '../types';

const KEY = '@works-without-signal/visits-v1';

export async function loadVisits(): Promise<Visit[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  // A process can close while a visit is marked Syncing; make it retryable on restart.
  return (parsed as Visit[]).map(visit => visit.status === 'Syncing' ? { ...visit, status: 'Pending' } : visit);
}

export async function saveVisits(visits: Visit[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(visits));
}
