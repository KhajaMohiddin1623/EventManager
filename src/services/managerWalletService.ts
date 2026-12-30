import { getSupabaseClient } from '../lib/supabase';

export interface ManagerCashAdvance {
  id: string;
  manager_id: string;
  manager?: { id: string; full_name: string; email: string } | null;
  amount: number;
  given_date: string;
  notes: string | null;
  given_by: string | null;
  created_at: string;
}

export interface ManagerSpendLog {
  id: string;
  manager_id: string;
  manager?: { id: string; full_name: string; email: string } | null;
  event_id: string | null;
  event?: { id: string; booking_ref: string; title: string } | null;
  amount: number;
  spent_date: string;
  category: string;
  where_spent: string;
  notes: string | null;
  created_at: string;
}

export const SPEND_CATEGORIES = [
  'Fuel / Petrol',
  'Vegetables & Market',
  'Groceries / Kirana',
  'Meat / Chicken / Fish',
  'Transport / Auto',
  'Labour / Helpers',
  'Decor / Flowers',
  'Water / Disposables',
  'Food / Tea for Crew',
  'Misc',
] as const;

export async function fetchManagerCashAdvances(): Promise<ManagerCashAdvance[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('manager_cash_advances')
    .select('*, manager:profiles!manager_cash_advances_manager_id_fkey(id, full_name, email)')
    .order('given_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) {
    // Graceful fallback if FK alias or migration not applied yet
    const fb = await sb
      .from('manager_cash_advances')
      .select('*')
      .order('given_date', { ascending: false });
    if (fb.error) return [];
    return (fb.data ?? []) as ManagerCashAdvance[];
  }
  return (data ?? []) as ManagerCashAdvance[];
}

export async function createManagerCashAdvance(input: {
  manager_id: string;
  amount: number;
  given_date: string;
  notes?: string;
  given_by: string;
}): Promise<ManagerCashAdvance> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('manager_cash_advances')
    .insert({
      manager_id: input.manager_id,
      amount: input.amount,
      given_date: input.given_date,
      notes: input.notes?.trim() || null,
      given_by: input.given_by,
    })
    .select()
    .single();
  if (error) throw error;
  return data as ManagerCashAdvance;
}

export async function deleteManagerCashAdvance(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('manager_cash_advances').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchManagerSpendLogs(): Promise<ManagerSpendLog[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('manager_spend_logs')
    .select(
      '*, manager:profiles!manager_spend_logs_manager_id_fkey(id, full_name, email), event:events(id, booking_ref, title)'
    )
    .order('spent_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) {
    const fb = await sb
      .from('manager_spend_logs')
      .select('*, event:events(id, booking_ref, title)')
      .order('spent_date', { ascending: false });
    if (fb.error) return [];
    return (fb.data ?? []) as ManagerSpendLog[];
  }
  return (data ?? []) as ManagerSpendLog[];
}

export async function createManagerSpendLog(input: {
  manager_id: string;
  event_id?: string | null;
  amount: number;
  spent_date: string;
  category: string;
  where_spent: string;
  notes?: string;
}): Promise<ManagerSpendLog> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('manager_spend_logs')
    .insert({
      manager_id: input.manager_id,
      event_id: input.event_id || null,
      amount: input.amount,
      spent_date: input.spent_date,
      category: input.category,
      where_spent: input.where_spent.trim(),
      notes: input.notes?.trim() || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as ManagerSpendLog;
}

export async function deleteManagerSpendLog(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('manager_spend_logs').delete().eq('id', id);
  if (error) throw error;
}
