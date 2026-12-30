import { getSupabaseClient } from '../lib/supabase';
import type {
  CustomerPayment,
  EventClosureItem,
  EventDocument,
  EventTask,
  ExpenseRecord,
  PartnerAssignment,
  TransportBooking,
} from '../types/database';

export async function fetchTasks(eventId?: string): Promise<EventTask[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('event_tasks')
    .select('*, event:events(id, booking_ref, title, event_date)')
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false });
  if (eventId) query = query.eq('event_id', eventId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as EventTask[];
}

export async function createTask(input: {
  event_id?: string | null;
  title: string;
  description?: string;
  assigned_to_name?: string;
  due_date?: string | null;
  priority: EventTask['priority'];
  created_by: string;
}): Promise<EventTask> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_tasks')
    .insert({
      event_id: input.event_id || null,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      assigned_to_name: input.assigned_to_name?.trim() || null,
      due_date: input.due_date || null,
      priority: input.priority,
      created_by: input.created_by,
    })
    .select()
    .single();
  if (error) throw error;
  return data as EventTask;
}

export async function updateTaskStatus(id: string, status: EventTask['status']): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb
    .from('event_tasks')
    .update({
      status,
      completed_at: status === 'completed' ? new Date().toISOString() : null,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function fetchPartnerAssignments(eventId?: string): Promise<PartnerAssignment[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('partner_assignments')
    .select(
      '*, partner:vendors_partners(*), event:events(id, booking_ref, title, event_date)'
    )
    .order('created_at', { ascending: false });
  if (eventId) query = query.eq('event_id', eventId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as PartnerAssignment[];
}

export async function createPartnerAssignment(input: {
  event_id: string;
  partner_id: string;
  service_name: string;
  agreed_cost: number;
  confirmation_status: PartnerAssignment['confirmation_status'];
  notes?: string;
  created_by: string;
}): Promise<PartnerAssignment> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('partner_assignments')
    .insert({
      ...input,
      service_name: input.service_name.trim(),
      notes: input.notes?.trim() || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as PartnerAssignment;
}

export async function updatePartnerAssignmentStatus(
  id: string,
  confirmation_status: PartnerAssignment['confirmation_status']
): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb
    .from('partner_assignments')
    .update({ confirmation_status })
    .eq('id', id);
  if (error) throw error;
}

export async function fetchTransportBookings(eventId?: string): Promise<TransportBooking[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('transport_bookings')
    .select('*, event:events(id, booking_ref, title, event_date)')
    .order('created_at', { ascending: false });
  if (eventId) query = query.eq('event_id', eventId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as TransportBooking[];
}

export async function createTransportBooking(input: {
  event_id: string;
  vehicle_type: string;
  vehicle_number?: string;
  driver_name?: string;
  driver_phone?: string;
  route_summary: string;
  pickup_time?: string | null;
  transport_cost: number;
  notes?: string;
  created_by: string;
}): Promise<TransportBooking> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('transport_bookings')
    .insert({
      ...input,
      pickup_time: input.pickup_time || null,
      notes: input.notes?.trim() || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as TransportBooking;
}

export async function fetchExpenses(eventId?: string): Promise<ExpenseRecord[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('expenses')
    .select('*, event:events(id, booking_ref, title)')
    .order('expense_date', { ascending: false });
  if (eventId) query = query.eq('event_id', eventId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as ExpenseRecord[];
}

export async function createExpense(input: {
  event_id?: string | null;
  category: ExpenseRecord['category'];
  description: string;
  amount: number;
  expense_date: string;
  paid_to?: string;
  payment_method: string;
  notes?: string;
  recorded_by: string;
}): Promise<ExpenseRecord> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('expenses')
    .insert({
      ...input,
      event_id: input.event_id || null,
      description: input.description.trim(),
      paid_to: input.paid_to?.trim() || null,
      notes: input.notes?.trim() || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as ExpenseRecord;
}

export async function deleteExpense(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('expenses').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchCustomerPayments(eventId?: string): Promise<CustomerPayment[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('customer_payments')
    .select('*, event:events(id, booking_ref, title), customer:customers(id, full_name, phone)')
    .order('payment_date', { ascending: false });
  if (eventId) query = query.eq('event_id', eventId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as CustomerPayment[];
}

export async function recordCustomerPayment(input: {
  event_id: string;
  customer_id: string;
  amount: number;
  payment_date: string;
  payment_method: CustomerPayment['payment_method'];
  reference_no?: string;
  notes?: string;
  recorded_by: string;
}): Promise<CustomerPayment> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('customer_payments')
    .insert({
      ...input,
      reference_no: input.reference_no?.trim() || null,
      notes: input.notes?.trim() || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as CustomerPayment;
}

export async function deleteCustomerPayment(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('customer_payments').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchEventDocuments(eventId?: string): Promise<EventDocument[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('event_documents')
    .select('*, event:events(id, booking_ref, title)')
    .order('created_at', { ascending: false });
  if (eventId) query = query.eq('event_id', eventId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as EventDocument[];
}

export async function uploadEventDocument(params: {
  eventId: string;
  title: string;
  documentType: string;
  file?: File;
  notes?: string;
  uploadedBy: string;
}): Promise<EventDocument> {
  const sb = getSupabaseClient();
  let storagePath: string | null = null;
  if (params.file) {
    storagePath = `${params.eventId}/${Date.now()}-${params.file.name}`;
    const { error: upErr } = await sb.storage
      .from('event-documents')
      .upload(storagePath, params.file);
    if (upErr) throw upErr;
  }
  const { data, error } = await sb
    .from('event_documents')
    .insert({
      event_id: params.eventId,
      title: params.title.trim(),
      document_type: params.documentType,
      storage_path: storagePath,
      notes: params.notes?.trim() || null,
      uploaded_by: params.uploadedBy,
    })
    .select()
    .single();
  if (error) throw error;
  return data as EventDocument;
}

export async function fetchEventClosureItems(eventId: string): Promise<EventClosureItem[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_closure_items')
    .select('*')
    .eq('event_id', eventId)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as EventClosureItem[];
}

export async function initializeDefaultClosureChecklist(eventId: string): Promise<void> {
  const sb = getSupabaseClient();
  const defaults = [
    'Verify catering actual ingredient usage, returns, and wastage',
    'Confirm all partner services settled & completed',
    'Verify staff attendance and Deksha counts for salary ledger',
    'Collect final customer balance or record payment terms',
    'Archive signed customer documents & feedback notes',
  ];
  const rows = defaults.map((label, idx) => ({
    event_id: eventId,
    label,
    sort_order: idx,
  }));
  const { error } = await sb.from('event_closure_items').insert(rows);
  if (error) throw error;
}

export async function toggleClosureItem(
  id: string,
  is_completed: boolean,
  userId: string
): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb
    .from('event_closure_items')
    .update({
      is_completed,
      completed_by: is_completed ? userId : null,
      completed_at: is_completed ? new Date().toISOString() : null,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function exportFullBusinessBackup(): Promise<{
  exportedAt: string;
  tables: Record<string, unknown[]>;
}> {
  const sb = getSupabaseClient();
  const tableNames = [
    'business_settings',
    'event_types',
    'customers',
    'events',
    'catalog_categories',
    'vendors_partners',
    'catalog_items',
    'event_services',
    'event_schedule_items',
    'event_templates',
    'inventory_categories',
    'suppliers',
    'inventory_items',
    'inventory_pack_options',
    'purchase_orders',
    'purchase_order_items',
    'stock_movements',
    'recipes',
    'recipe_ingredients',
    'menus',
    'menu_dishes',
    'event_menus',
    'event_ingredient_plans',
    'staff_members',
    'staff_allocations',
    'salary_ledger',
    'vadakam_requests',
    'staff_payouts',
    'event_tasks',
    'partner_assignments',
    'transport_bookings',
    'expenses',
    'customer_payments',
    'event_documents',
    'event_closure_items',
  ];

  const tables: Record<string, unknown[]> = {};
  for (const name of tableNames) {
    const { data, error } = await sb.from(name).select('*');
    if (error) throw new Error(`Backup failed on table ${name}: ${error.message}`);
    tables[name] = data ?? [];
  }

  return {
    exportedAt: new Date().toISOString(),
    tables,
  };
}
