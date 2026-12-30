import { getSupabaseClient } from '../lib/supabase';
import type {
  CatalogCategory,
  CatalogItem,
  EventRecord,
  EventScheduleItem,
  EventServiceItem,
  EventTemplate,
  FulfillmentStatus,
  FulfillmentType,
  PricingMethod,
  VendorPartner,
} from '../types/database';

export async function fetchCatalogCategories(): Promise<CatalogCategory[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('catalog_categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CatalogCategory[];
}

export async function createCatalogCategory(name: string, description?: string): Promise<CatalogCategory> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('catalog_categories')
    .insert({ name: name.trim(), description: description?.trim() || null })
    .select()
    .single();
  if (error) throw error;
  return data as CatalogCategory;
}

export async function fetchVendors(): Promise<VendorPartner[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('vendors_partners')
    .select('*')
    .order('company_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as VendorPartner[];
}

export async function upsertVendor(input: Partial<VendorPartner> & { company_name: string; phone: string }): Promise<VendorPartner> {
  const sb = getSupabaseClient();
  const payload = {
    company_name: input.company_name.trim(),
    contact_person: input.contact_person?.trim() || null,
    phone: input.phone.trim(),
    email: input.email?.trim() || null,
    service_specialty: input.service_specialty?.trim() || null,
    notes: input.notes?.trim() || null,
    is_active: input.is_active ?? true,
  };
  if (input.id) {
    const { data, error } = await sb.from('vendors_partners').update(payload).eq('id', input.id).select().single();
    if (error) throw error;
    return data as VendorPartner;
  }
  const { data, error } = await sb.from('vendors_partners').insert(payload).select().single();
  if (error) throw error;
  return data as VendorPartner;
}

export async function fetchCatalogItems(): Promise<CatalogItem[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('catalog_items')
    .select('*, category:catalog_categories(id, name), partner:vendors_partners(id, company_name, phone)')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CatalogItem[];
}

export async function upsertCatalogItem(input: {
  id?: string;
  category_id: string;
  name: string;
  description?: string | null;
  customer_description?: string | null;
  image_url?: string | null;
  pricing_method: PricingMethod;
  unit_label: string;
  selling_price: number;
  internal_cost: number;
  fulfillment_type: FulfillmentType;
  default_partner_id?: string | null;
  is_available?: boolean;
  is_active?: boolean;
  notes?: string | null;
}): Promise<CatalogItem> {
  const sb = getSupabaseClient();
  const payload = {
    category_id: input.category_id,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    customer_description: input.customer_description?.trim() || null,
    image_url: input.image_url?.trim() || null,
    pricing_method: input.pricing_method,
    unit_label: input.unit_label.trim() || 'item',
    selling_price: input.selling_price,
    internal_cost: input.internal_cost,
    fulfillment_type: input.fulfillment_type,
    default_partner_id: input.fulfillment_type === 'partner' ? input.default_partner_id || null : null,
    is_available: input.is_available ?? true,
    is_active: input.is_active ?? true,
    notes: input.notes?.trim() || null,
  };
  if (input.id) {
    const { data, error } = await sb.from('catalog_items').update(payload).eq('id', input.id).select().single();
    if (error) throw error;
    return data as CatalogItem;
  }
  const { data, error } = await sb.from('catalog_items').insert(payload).select().single();
  if (error) throw error;
  return data as CatalogItem;
}

export async function deleteCatalogItem(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('catalog_items').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchEventServices(eventId: string): Promise<EventServiceItem[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_services')
    .select('*, partner:vendors_partners(id, company_name, phone)')
    .eq('event_id', eventId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as EventServiceItem[];
}

export async function addEventService(input: {
  event_id: string;
  catalog_item_id?: string | null;
  category_name: string;
  item_name: string;
  customer_description?: string | null;
  pricing_method: PricingMethod;
  unit_label: string;
  quantity: number;
  use_guest_count: boolean;
  unit_selling_price: number;
  unit_internal_cost: number;
  fulfillment_type: FulfillmentType;
  partner_id?: string | null;
  fulfillment_status?: FulfillmentStatus;
}): Promise<EventServiceItem> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_services')
    .insert({
      ...input,
      fulfillment_status:
        input.fulfillment_status ?? (input.fulfillment_type === 'in_house' ? 'confirmed' : 'unassigned'),
    })
    .select()
    .single();
  if (error) throw error;
  return data as EventServiceItem;
}

export async function updateEventService(
  id: string,
  patch: Partial<
    Pick<
      EventServiceItem,
      'quantity' | 'unit_selling_price' | 'unit_internal_cost' | 'partner_id' | 'fulfillment_status' | 'notes'
    >
  >
): Promise<EventServiceItem> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.from('event_services').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as EventServiceItem;
}

export async function removeEventService(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('event_services').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchEventSchedule(eventId: string): Promise<EventScheduleItem[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_schedule_items')
    .select('*')
    .eq('event_id', eventId)
    .order('time_slot', { ascending: true });
  if (error) throw error;
  return (data ?? []) as EventScheduleItem[];
}

export async function addEventScheduleItem(input: {
  event_id: string;
  time_slot: string;
  title: string;
  description?: string;
  responsible_role?: string;
}): Promise<EventScheduleItem> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_schedule_items')
    .insert({
      event_id: input.event_id,
      time_slot: input.time_slot,
      title: input.title.trim(),
      description: input.description?.trim() || null,
      responsible_role: input.responsible_role?.trim() || null,
    })
    .select()
    .single();
  if (error) throw error;
  return data as EventScheduleItem;
}

export async function deleteEventScheduleItem(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('event_schedule_items').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchEventTemplates(): Promise<EventTemplate[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_templates')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as EventTemplate[];
}

export async function saveEventAsTemplate(input: {
  name: string;
  event: EventRecord;
  services: EventServiceItem[];
  schedule: EventScheduleItem[];
  actorId: string;
}): Promise<EventTemplate> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('event_templates')
    .insert({
      name: input.name.trim(),
      default_event_type_name: input.event.event_type_name,
      suggested_guest_count: input.event.guest_count,
      catering_mode: input.event.catering_mode,
      services_snapshot: input.services.map((s) => ({
        catalog_item_id: s.catalog_item_id,
        category_name: s.category_name,
        item_name: s.item_name,
        customer_description: s.customer_description,
        pricing_method: s.pricing_method,
        unit_label: s.unit_label,
        quantity: s.quantity,
        use_guest_count: s.use_guest_count,
        unit_selling_price: s.unit_selling_price,
        unit_internal_cost: s.unit_internal_cost,
        fulfillment_type: s.fulfillment_type,
        partner_id: s.partner_id,
      })),
      schedule_snapshot: input.schedule.map((item) => ({
        time_slot: item.time_slot,
        title: item.title,
        description: item.description,
        responsible_role: item.responsible_role,
      })),
      internal_notes: input.event.internal_notes,
      created_by: input.actorId,
    })
    .select()
    .single();
  if (error) throw error;
  return data as EventTemplate;
}

export async function applyTemplateToNewDraft(input: {
  template: EventTemplate;
  customerId: string;
  title: string;
  eventDate: string;
  startTime: string;
  venueName: string;
  guestCount: number;
  actorId: string;
}): Promise<EventRecord> {
  const sb = getSupabaseClient();
  const { data: createdEvent, error: evError } = await sb
    .from('events')
    .insert({
      booking_ref: '',
      customer_id: input.customerId,
      event_type_name: input.template.default_event_type_name,
      title: input.title.trim(),
      event_date: input.eventDate,
      start_time: input.startTime,
      venue_name: input.venueName.trim(),
      guest_count: input.guestCount,
      catering_mode: input.template.catering_mode,
      booking_status: 'draft',
      payment_status: 'unpaid',
      internal_notes: input.template.internal_notes,
      created_by: input.actorId,
      updated_by: input.actorId,
    })
    .select()
    .single();
  if (evError) throw evError;

  const eventId = (createdEvent as EventRecord).id;

  if (input.template.services_snapshot.length > 0) {
    const servicesToInsert = input.template.services_snapshot.map((s) => ({
      event_id: eventId,
      catalog_item_id: s.catalog_item_id ?? null,
      category_name: s.category_name,
      item_name: s.item_name,
      customer_description: s.customer_description ?? null,
      pricing_method: s.pricing_method,
      unit_label: s.unit_label,
      quantity: s.use_guest_count ? input.guestCount : s.quantity,
      use_guest_count: s.use_guest_count,
      unit_selling_price: s.unit_selling_price,
      unit_internal_cost: s.unit_internal_cost,
      fulfillment_type: s.fulfillment_type,
      partner_id: s.partner_id ?? null,
      fulfillment_status: s.fulfillment_type === 'in_house' ? 'confirmed' : 'unassigned',
    }));
    const { error: svcErr } = await sb.from('event_services').insert(servicesToInsert);
    if (svcErr) throw svcErr;
  }

  if (input.template.schedule_snapshot.length > 0) {
    const scheduleToInsert = input.template.schedule_snapshot.map((sch, idx) => ({
      event_id: eventId,
      time_slot: sch.time_slot,
      title: sch.title,
      description: sch.description ?? null,
      responsible_role: sch.responsible_role ?? null,
      sort_order: idx,
    }));
    const { error: schErr } = await sb.from('event_schedule_items').insert(scheduleToInsert);
    if (schErr) throw schErr;
  }

  return createdEvent as EventRecord;
}
