import { Shop } from '../types';
import { supabase } from './supabaseClient';

export async function loadAssignedShops(agentId: string): Promise<Shop[]> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const { data: assignments, error: assignmentError } = await supabase
    .from('agent_shop_assignments')
    .select('shop_id')
    .eq('agent_id', agentId);
  if (assignmentError) throw assignmentError;
  if (assignments.length === 0) return [];

  const { data, error } = await supabase
    .from('shops')
    .select('id, name, address, contact')
    .in('id', assignments.map(assignment => assignment.shop_id));
  if (error) throw error;

  return data;
}
