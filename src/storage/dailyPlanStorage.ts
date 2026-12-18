import AsyncStorage from '@react-native-async-storage/async-storage';
import { DailyPlan } from '../types';

const KEY = '@works-without-signal/daily-plans-v1';

export async function loadDailyPlans(): Promise<DailyPlan[]> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed as DailyPlan[];
}

export async function saveDailyPlans(plans: DailyPlan[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(plans));
}
