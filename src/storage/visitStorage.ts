import AsyncStorage from '@react-native-async-storage/async-storage';
import { Visit } from '../types';
import { recoverInterruptedVisits } from '../utils/syncQueue';

const KEY = '@works-without-signal/visits-v1';

export async function loadVisits(agentId: string): Promise<Visit[]> {
  const raw = await AsyncStorage.getItem(`${KEY}:${agentId}`);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return recoverInterruptedVisits(parsed as Visit[]);
}

export async function saveVisits(agentId: string, visits: Visit[]): Promise<void> {
  await AsyncStorage.setItem(`${KEY}:${agentId}`, JSON.stringify(visits));
}
