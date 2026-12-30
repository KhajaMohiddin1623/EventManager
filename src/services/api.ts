import { getSupabaseClient } from '../lib/supabase';
import { normalizePhone } from '../lib/formatters';
import type {
  BookingStatus,
  BusinessSettings,
  CateringMode,
  Customer,
  EventRecord,
  EventType,
  ManagerPermissions,
  UserProfile,
  UserRole,
} from '../types/database';

export async function fetchEventTypes(): Promise<EventType[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_types')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as EventType[];
}

export async function fetchCustomers(search = ''): Promise<Customer[]> {
  const sb = getSupabaseClient();
  let query = sb.from('customers').select('*').order('created_at', { ascending: false });
  const trimmed = search.trim();
  if (trimmed) {
    query = query.or(`full_name.ilike.%${trimmed}%,phone.ilike.%${trimmed}%`);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Customer[];
}

export async function upsertCustomer(input: {
  id?: string;
  full_name: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  created_by?: string | null;
}): Promise<Customer> {
  const sb = getSupabaseClient();
  const payload = {
    full_name: input.full_name.trim(),
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    address: input.address?.trim() || null,
    notes: input.notes?.trim() || null,
  };

  if (input.id) {
    const { data, error } = await sb
      .from('customers')
      .update(payload)
      .eq('id', input.id)
      .select()
      .single();
    if (error) throw error;
    return data as Customer;
  }

  const normalized = normalizePhone(input.phone);
  if (normalized) {
    const { data: existing } = await sb
      .from('customers')
      .select('*')
      .eq('normalized_phone', normalized)
      .maybeSingle();
    if (existing) {
      throw new Error(
        `A customer with phone "${existing.phone}" (${existing.full_name}) already exists.`
      );
    }
  }

  const { data, error } = await sb
    .from('customers')
    .insert({ ...payload, created_by: input.created_by ?? null })
    .select()
    .single();
  if (error) throw error;
  return data as Customer;
}

export async function fetchEvents(filters?: {
  status?: BookingStatus | 'all';
  cateringMode?: CateringMode | 'all';
  search?: string;
  fromDate?: string;
  toDate?: string;
}): Promise<EventRecord[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('events')
    .select('*, customer:customers(id, full_name, phone, email, address)')
    .order('event_date', { ascending: true })
    .order('start_time', { ascending: true });

  if (filters?.status && filters.status !== 'all') {
    query = query.eq('booking_status', filters.status);
  }
  if (filters?.cateringMode && filters.cateringMode !== 'all') {
    query = query.eq('catering_mode', filters.cateringMode);
  }
  if (filters?.fromDate) {
    query = query.gte('event_date', filters.fromDate);
  }
  if (filters?.toDate) {
    query = query.lte('event_date', filters.toDate);
  }

  const { data, error } = await query;
  if (error) throw error;

  let rows = (data ?? []) as EventRecord[];
  const q = filters?.search?.trim().toLowerCase();
  if (q) {
    rows = rows.filter(
      (ev) =>
        ev.title.toLowerCase().includes(q) ||
        ev.booking_ref.toLowerCase().includes(q) ||
        ev.venue_name.toLowerCase().includes(q) ||
        ev.event_type_name.toLowerCase().includes(q) ||
        (ev.customer?.full_name.toLowerCase().includes(q) ?? false) ||
        (ev.customer?.phone.toLowerCase().includes(q) ?? false)
    );
  }
  return rows;
}

export async function fetchEventById(id: string): Promise<EventRecord> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('events')
    .select('*, customer:customers(id, full_name, phone, email, address)')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as EventRecord;
}

export interface CreateQuickBookingInput {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  eventTypeId?: string | null;
  eventTypeName: string;
  title?: string;
  eventDate: string;
  startTime: string;
  endTime?: string | null;
  venueName: string;
  venueAddress?: string | null;
  guestCount: number;
  cateringMode: CateringMode;
  initialServices: string[];
  bookingStatus: BookingStatus;
  internalNotes?: string | null;
  actorId: string;
}

export async function createQuickBooking(input: CreateQuickBookingInput): Promise<EventRecord> {
  const sb = getSupabaseClient();
  let customerId = input.customerId;

  if (!customerId) {
    const normalized = normalizePhone(input.customerPhone);
    if (normalized) {
      const { data: existing } = await sb
        .from('customers')
        .select('id')
        .eq('normalized_phone', normalized)
        .maybeSingle();
      if (existing) {
        customerId = existing.id as string;
      }
    }
  }

  if (!customerId) {
    const createdCustomer = await upsertCustomer({
      full_name: input.customerName,
      phone: input.customerPhone,
      created_by: input.actorId,
    });
    customerId = createdCustomer.id;
  }

  const derivedTitle =
    input.title?.trim() || `${input.customerName.trim()} — ${input.eventTypeName.trim()}`;

  const { data, error } = await sb
    .from('events')
    .insert({
      booking_ref: '',
      customer_id: customerId,
      event_type_id: input.eventTypeId || null,
      event_type_name: input.eventTypeName.trim(),
      title: derivedTitle,
      event_date: input.eventDate,
      start_time: input.startTime,
      end_time: input.endTime || null,
      venue_name: input.venueName.trim(),
      venue_address: input.venueAddress?.trim() || null,
      guest_count: input.guestCount,
      catering_mode: input.cateringMode,
      initial_services: input.initialServices,
      booking_status: input.bookingStatus,
      internal_notes: input.internalNotes?.trim() || null,
      created_by: input.actorId,
      updated_by: input.actorId,
    })
    .select('*, customer:customers(id, full_name, phone, email, address)')
    .single();

  if (error) throw error;
  return data as EventRecord;
}

export async function updateEvent(
  id: string,
  patch: Partial<
    Pick<
      EventRecord,
      | 'title'
      | 'event_type_id'
      | 'event_type_name'
      | 'event_date'
      | 'start_time'
      | 'end_time'
      | 'venue_name'
      | 'venue_address'
      | 'guest_count'
      | 'deksha_count'
      | 'catering_mode'
      | 'initial_services'
      | 'booking_status'
      | 'selling_total'
      | 'discount_amount'
      | 'payment_due_date'
      | 'internal_notes'
      | 'customer_notes'
      | 'allocated_manager_id'
      | 'updated_by'
    >
  >
): Promise<EventRecord> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('events')
    .update(patch)
    .eq('id', id)
    .select('*, customer:customers(id, full_name, phone, email, address)')
    .single();
  if (error) throw error;
  return data as EventRecord;
}

export async function duplicateEventAsDraft(
  source: EventRecord,
  overrides: {
    customerId: string;
    eventDate: string;
    startTime: string;
    guestCount: number;
    venueName: string;
    title: string;
    actorId: string;
  }
): Promise<EventRecord> {
  const sb = getSupabaseClient();
  // Explicitly copy planning details only — never copy old payments, collected amounts, or completed status
  const { data, error } = await sb
    .from('events')
    .insert({
      booking_ref: '',
      customer_id: overrides.customerId,
      event_type_id: source.event_type_id,
      event_type_name: source.event_type_name,
      title: overrides.title.trim(),
      event_date: overrides.eventDate,
      start_time: overrides.startTime,
      end_time: source.end_time,
      venue_name: overrides.venueName.trim(),
      venue_address: source.venue_address,
      guest_count: overrides.guestCount,
      catering_mode: source.catering_mode,
      initial_services: source.initial_services,
      booking_status: 'draft',
      payment_status: 'unpaid',
      selling_total: 0,
      discount_amount: 0,
      estimated_internal_cost: 0,
      actual_internal_cost: 0,
      amount_collected: 0,
      internal_notes: source.internal_notes,
      customer_notes: source.customer_notes,
      duplicated_from_event_id: source.id,
      created_by: overrides.actorId,
      updated_by: overrides.actorId,
    })
    .select('*, customer:customers(id, full_name, phone, email, address)')
    .single();
  if (error) throw error;
  return data as EventRecord;
}

export async function fetchAllProfiles(): Promise<UserProfile[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .order('role', { ascending: true })
    .order('full_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as UserProfile[];
}

export async function updateProfileAdmin(
  userId: string,
  patch: {
    role?: UserRole;
    is_active?: boolean;
    permissions?: ManagerPermissions;
  }
): Promise<UserProfile> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data as UserProfile;
}

export async function updateBusinessSettings(
  patch: Partial<
    Pick<
      BusinessSettings,
      | 'business_name'
      | 'tagline'
      | 'phone'
      | 'email'
      | 'address'
      | 'currency_code'
      | 'currency_symbol'
      | 'timezone'
      | 'default_deksha_guest_ratio'
      | 'updated_by'
    >
  >
): Promise<BusinessSettings> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('business_settings')
    .update(patch)
    .eq('id', 1)
    .select()
    .single();
  if (error) throw error;
  return data as BusinessSettings;
}
