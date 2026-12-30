import { getSupabaseClient } from '../lib/supabase';
import type {
  SalaryLedgerEntry,
  StaffAllocation,
  StaffLanguage,
  StaffMember,
  StaffPayout,
  StaffRateMode,
  VadakamRequest,
} from '../types/database';

export async function fetchStaffMembers(): Promise<StaffMember[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('staff_members')
    .select('*')
    .order('is_active', { ascending: false })
    .order('full_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as StaffMember[];
}

export async function upsertStaffMember(input: {
  id?: string;
  full_name: string;
  phone: string;
  email?: string | null;
  photo_path?: string | null;
  language_preference: StaffLanguage;
  primary_role: string;
  daily_rate: number;
  rate_mode: StaffRateMode;
  per_deksha_rate: number;
  per_guest_rate: number;
  is_active: boolean;
  notes?: string | null;
}): Promise<StaffMember> {
  const sb = getSupabaseClient();
  const payload = {
    full_name: input.full_name.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    photo_path: input.photo_path ?? null,
    language_preference: input.language_preference,
    primary_role: input.primary_role.trim(),
    daily_rate: input.daily_rate,
    rate_mode: input.rate_mode,
    per_deksha_rate: input.per_deksha_rate,
    per_guest_rate: input.per_guest_rate,
    is_active: input.is_active,
    notes: input.notes?.trim() || null,
  };
  if (input.id) {
    const { data, error } = await sb
      .from('staff_members')
      .update(payload)
      .eq('id', input.id)
      .select()
      .single();
    if (error) throw error;
    return data as StaffMember;
  }
  const { data, error } = await sb.from('staff_members').insert(payload).select().single();
  if (error) throw error;
  return data as StaffMember;
}

export async function uploadStaffPhoto(staffId: string, file: File): Promise<string> {
  const sb = getSupabaseClient();
  const ext = file.name.split('.').pop() || 'jpg';
  const path = `${staffId}/${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('staff-photos').upload(path, file, { upsert: true });
  if (error) throw error;
  return path;
}

export async function getStaffPhotoUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const sb = getSupabaseClient();
  const { data, error } = await sb.storage.from('staff-photos').createSignedUrl(path, 3600);
  if (error) return null;
  return data.signedUrl;
}

export async function fetchStaffAllocations(eventId?: string): Promise<StaffAllocation[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('staff_allocations')
    .select(
      '*, event:events(id, booking_ref, title, event_date, start_time, venue_name), staff:staff_members(id, full_name, phone, primary_role, language_preference)'
    )
    .order('allocation_date', { ascending: false });
  if (eventId) {
    query = query.eq('event_id', eventId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as StaffAllocation[];
}

export async function allocateStaffToEvent(params: {
  eventId: string;
  staffId: string;
  roleOnEvent: string;
  daysWorked?: number;
  dekshaCount?: number;
  overrideConflict?: boolean;
  overrideReason?: string;
}): Promise<StaffAllocation> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.rpc('allocate_staff_to_event', {
    p_event_id: params.eventId,
    p_staff_id: params.staffId,
    p_role_on_event: params.roleOnEvent,
    p_days_worked: params.daysWorked ?? 1,
    p_deksha_count: params.dekshaCount ?? null,
    p_override_conflict: params.overrideConflict ?? false,
    p_override_reason: params.overrideReason ?? null,
  });
  if (error) throw error;
  return data as StaffAllocation;
}

export async function creditDueStaffSalaries(): Promise<number> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.rpc('credit_due_staff_salaries');
  if (error) throw error;
  return Number(data ?? 0);
}

export async function fetchSalaryLedger(): Promise<SalaryLedgerEntry[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('salary_ledger')
    .select(
      '*, staff:staff_members(id, full_name, primary_role), event:events(id, booking_ref, title)'
    )
    .order('earned_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SalaryLedgerEntry[];
}

export async function fetchVadakamRequests(): Promise<VadakamRequest[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('vadakam_requests')
    .select(
      '*, staff:staff_members(id, full_name, phone), event:events(id, booking_ref, title)'
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as VadakamRequest[];
}

export async function createVadakamRequest(input: {
  staff_id: string;
  event_id?: string | null;
  amount: number;
  request_date: string;
  reason: string;
  created_by: string;
}): Promise<VadakamRequest> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('vadakam_requests')
    .insert({
      staff_id: input.staff_id,
      event_id: input.event_id || null,
      amount: input.amount,
      request_date: input.request_date,
      reason: input.reason.trim(),
      created_by: input.created_by,
    })
    .select()
    .single();
  if (error) throw error;
  return data as VadakamRequest;
}

export async function decideVadakamRequest(
  requestId: string,
  decision: 'approved' | 'rejected',
  notes?: string
): Promise<VadakamRequest> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.rpc('decide_vadakam_request', {
    p_request_id: requestId,
    p_status: decision,
    p_notes: notes ?? null,
  });
  if (error) throw error;
  return data as VadakamRequest;
}

export async function fetchStaffPayouts(): Promise<StaffPayout[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('staff_payouts')
    .select('*, staff:staff_members(id, full_name)')
    .order('payout_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as StaffPayout[];
}

export async function recordStaffPayout(input: {
  staff_id: string;
  payout_date: string;
  gross_earnings_paid: number;
  vadakam_deducted: number;
  payment_method: string;
  notes?: string;
  created_by: string;
}): Promise<StaffPayout> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('staff_payouts')
    .insert({
      staff_id: input.staff_id,
      payout_date: input.payout_date,
      gross_earnings_paid: input.gross_earnings_paid,
      vadakam_deducted: input.vadakam_deducted,
      payment_method: input.payment_method,
      notes: input.notes?.trim() || null,
      created_by: input.created_by,
    })
    .select()
    .single();
  if (error) throw error;
  return data as StaffPayout;
}
