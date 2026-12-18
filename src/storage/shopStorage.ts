import AsyncStorage from '@react-native-async-storage/async-storage';
import { Shop } from '../types';

const KEY = '@works-without-signal/shops-v1';

export async function loadShops(agentId: string): Promise<Shop[]> {
  const raw = await AsyncStorage.getItem(`${KEY}:${agentId}`);
  if (!raw) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed as Shop[];
}

export async function saveShops(agentId: string, shops: Shop[]): Promise<void> {
  await AsyncStorage.setItem(`${KEY}:${agentId}`, JSON.stringify(shops));
}
