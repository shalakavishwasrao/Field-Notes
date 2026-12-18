import AsyncStorage from '@react-native-async-storage/async-storage';
import { DailyPlan } from '../types';

const KEY = '@works-without-signal/daily-plans-v1';

export async function loadDailyPlans(agentId: string): Promise<DailyPlan[]> {
  const raw = await AsyncStorage.getItem(`${KEY}:${agentId}`);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed as DailyPlan[];
}

export async function saveDailyPlans(agentId: string, plans: DailyPlan[]): Promise<void> {
  await AsyncStorage.setItem(`${KEY}:${agentId}`, JSON.stringify(plans));
}
