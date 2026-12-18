import { Visit } from '../types';
import { supabase } from './supabaseClient';

export async function syncVisit(agentId: string, visit: Visit): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (!visit.shopId) throw new Error('This visit is not linked to an assigned shop.');

  const { error } = await supabase.from('visits').insert({
    client_visit_id: visit.id,
    agent_id: agentId,
    shop_id: visit.shopId,
    shop_name: visit.shopName,
    outcome: visit.outcome,
    notes: visit.notes,
    created_at: new Date(visit.createdAt).toISOString(),
    date_key: visit.dateKey,
    follow_up_date: visit.followUpDate || null,
    location: visit.location || null,
    products: visit.products || [],
  });

  if (error?.code === '23505') return;
  if (error) throw error;
}
