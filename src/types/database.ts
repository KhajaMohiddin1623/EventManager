export type UserRole = 'owner' | 'manager' | 'presenter' | 'staff';

export type ThemePreference = 'light' | 'dark' | 'system';

export type BookingStatus = 'draft' | 'confirmed' | 'completed' | 'cancelled';

export type CateringMode = 'catering' | 'cooking_only' | 'none';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'overdue';

export type PermissionKey =
  | 'can_create_bookings'
  | 'can_edit_bookings'
  | 'can_delete_bookings'
  | 'can_view_financials'
  | 'can_record_payments'
  | 'can_delete_financial_records'
  | 'can_manage_inventory'
  | 'can_adjust_stock'
  | 'can_manage_staff'
  | 'can_override_staff_conflicts'
  | 'can_approve_vadakam'
  | 'can_manage_salary_rules'
  | 'can_manage_catalog'
  | 'can_manage_vendors'
  | 'can_export_backups';

export type ManagerPermissions = Record<PermissionKey, boolean>;

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  theme_preference: ThemePreference;
  permissions: ManagerPermissions;
  created_at: string;
  updated_at: string;
}

export interface BusinessSettings {
  id: number;
  business_name: string;
  tagline: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  currency_code: string;
  currency_symbol: string;
  timezone: string;
  default_deksha_guest_ratio: number;
  updated_at: string;
  updated_by: string | null;
}

export interface EventType {
  id: string;
  name: string;
  color: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Customer {
  id: string;
  full_name: string;
  phone: string;
  normalized_phone: string;
  email: string | null;
  address: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventRecord {
  id: string;
  booking_ref: string;
  customer_id: string;
  customer?: Pick<Customer, 'id' | 'full_name' | 'phone' | 'email' | 'address'> | null;
  event_type_id: string | null;
  event_type_name: string;
  title: string;
  event_date: string;
  start_time: string;
  end_time: string | null;
  venue_name: string;
  venue_address: string | null;
  guest_count: number;
  deksha_count: number;
  catering_mode: CateringMode;
  initial_services: string[];
  booking_status: BookingStatus;
  payment_status: PaymentStatus;
  selling_total: number;
  discount_amount: number;
  net_selling_total: number;
  estimated_internal_cost: number;
  actual_internal_cost: number;
  amount_collected: number;
  payment_due_date: string | null;
  internal_notes: string | null;
  customer_notes: string | null;
  duplicated_from_event_id: string | null;
  allocated_manager_id?: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CatalogCategory {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface VendorPartner {
  id: string;
  company_name: string;
  contact_person: string | null;
  phone: string;
  email: string | null;
  service_specialty: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type PricingMethod = 'fixed' | 'per_person' | 'per_unit' | 'custom';
export type FulfillmentType = 'in_house' | 'partner';
export type FulfillmentStatus = 'unassigned' | 'requested' | 'confirmed' | 'completed' | 'cancelled';

export interface CatalogItem {
  id: string;
  category_id: string;
  category?: Pick<CatalogCategory, 'id' | 'name'> | null;
  name: string;
  description: string | null;
  customer_description: string | null;
  image_url: string | null;
  pricing_method: PricingMethod;
  unit_label: string;
  selling_price: number;
  internal_cost: number;
  fulfillment_type: FulfillmentType;
  default_partner_id: string | null;
  partner?: Pick<VendorPartner, 'id' | 'company_name' | 'phone'> | null;
  is_available: boolean;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventServiceItem {
  id: string;
  event_id: string;
  catalog_item_id: string | null;
  category_name: string;
  item_name: string;
  customer_description: string | null;
  pricing_method: PricingMethod;
  unit_label: string;
  quantity: number;
  use_guest_count: boolean;
  unit_selling_price: number;
  unit_internal_cost: number;
  line_selling_total: number;
  line_internal_cost: number;
  fulfillment_type: FulfillmentType;
  partner_id: string | null;
  partner?: Pick<VendorPartner, 'id' | 'company_name' | 'phone'> | null;
  fulfillment_status: FulfillmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventScheduleItem {
  id: string;
  event_id: string;
  time_slot: string;
  title: string;
  description: string | null;
  responsible_role: string | null;
  sort_order: number;
  created_at: string;
}

export interface EventTemplate {
  id: string;
  name: string;
  default_event_type_name: string;
  suggested_guest_count: number;
  catering_mode: CateringMode;
  services_snapshot: Array<{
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
  }>;
  schedule_snapshot: Array<{
    time_slot: string;
    title: string;
    description?: string | null;
    responsible_role?: string | null;
  }>;
  tasks_snapshot: Array<{ title: string; priority: 'low' | 'medium' | 'high' | 'urgent' }>;
  materials_snapshot: unknown[];
  staff_roles_snapshot: unknown[];
  internal_notes: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryCategory {
  id: string;
  name: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export type InventoryUnit = 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'pkt' | 'box' | 'tin' | 'set';

export type PurchaseMethod = 'fixed_pack' | 'bulk_weight' | 'individual_pieces' | 'bulk_volume';

export type PurchaseOrderStatus = 'draft' | 'ordered' | 'partially_received' | 'received' | 'cancelled';

export interface Supplier {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string;
  email: string | null;
  category_specialty: string | null;
  market_area: string | null;
  address: string | null;
  payment_terms: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryPackOption {
  id: string;
  inventory_item_id: string;
  supplier_id: string | null;
  supplier?: Pick<Supplier, 'id' | 'name' | 'market_area'> | null;
  pack_label: string;
  purchase_unit_label: string;
  pack_size: number;
  pack_size_unit: InventoryUnit;
  min_order_qty: number;
  order_increment: number;
  price_per_pack: number;
  is_default: boolean;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface InventoryItem {
  id: string;
  category_id: string;
  category?: Pick<InventoryCategory, 'id' | 'name'> | null;
  name: string;
  default_unit: InventoryUnit;
  purchase_method?: PurchaseMethod;
  purchase_unit_label?: string;
  pack_size?: number;
  pack_size_unit?: InventoryUnit;
  min_order_qty?: number;
  order_increment?: number;
  default_supplier_id?: string | null;
  supplier?: Pick<Supplier, 'id' | 'name' | 'phone' | 'market_area'> | null;
  pack_options?: InventoryPackOption[];
  current_stock: number;
  reserved_stock: number;
  min_stock_threshold: number;
  unit_cost: number;
  supplier_name: string | null;
  storage_location: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type StockMovementType =
  | 'opening'
  | 'purchase'
  | 'received'
  | 'reservation'
  | 'release_reservation'
  | 'issue'
  | 'return'
  | 'consumption'
  | 'wastage'
  | 'damaged'
  | 'adjustment';

export interface StockMovement {
  id: string;
  item_id: string;
  item?: Pick<InventoryItem, 'id' | 'name' | 'default_unit'> | null;
  event_id: string | null;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title'> | null;
  purchase_order_id?: string | null;
  supplier_id?: string | null;
  supplier?: Pick<Supplier, 'id' | 'name'> | null;
  movement_type: StockMovementType;
  quantity: number;
  unit: string;
  pack_qty?: number | null;
  pack_label?: string | null;
  ordered_qty?: number | null;
  unit_cost: number | null;
  movement_date: string;
  reason: string;
  allow_negative_override: boolean;
  created_by: string | null;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  supplier_id: string | null;
  supplier?: Pick<Supplier, 'id' | 'name' | 'phone' | 'market_area'> | null;
  supplier_name: string | null;
  event_id: string | null;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title' | 'event_date'> | null;
  status: PurchaseOrderStatus;
  order_date: string;
  expected_delivery_date: string | null;
  bill_reference: string | null;
  total_estimated_cost: number;
  total_actual_cost: number;
  notes: string | null;
  items?: PurchaseOrderItem[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface PurchaseOrderItem {
  id: string;
  purchase_order_id: string;
  inventory_item_id: string;
  inventory_item?: Pick<InventoryItem, 'id' | 'name' | 'default_unit' | 'purchase_method' | 'purchase_unit_label' | 'pack_size' | 'pack_size_unit'> | null;
  required_qty: number;
  available_stock_snapshot: number;
  net_shortage_qty: number;
  purchase_method: PurchaseMethod;
  pack_label: string;
  purchase_unit_label: string;
  pack_size: number;
  pack_size_unit: InventoryUnit;
  ordered_pack_qty: number;
  ordered_stock_qty: number;
  actual_received_pack_qty: number | null;
  actual_received_stock_qty: number | null;
  stock_unit: InventoryUnit;
  unit_price_per_pack: number;
  estimated_line_total: number;
  actual_line_total: number | null;
  variance_reason: string | null;
  received_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Recipe {
  id: string;
  name: string;
  category: string;
  base_servings: number;
  yield_factor: number;
  prep_notes: string | null;
  image_url?: string | null;
  per_plate_price?: number;
  is_active: boolean;
  ingredients?: RecipeIngredient[];
  created_at: string;
  updated_at: string;
}

export interface RecipeIngredient {
  id: string;
  recipe_id: string;
  inventory_item_id: string;
  inventory_item?: Pick<InventoryItem, 'id' | 'name' | 'default_unit' | 'unit_cost' | 'current_stock' | 'reserved_stock'> | null;
  quantity_per_base: number;
  unit: InventoryUnit;
  notes: string | null;
}

export interface Menu {
  id: string;
  name: string;
  description: string | null;
  image_url?: string | null;
  per_person_selling_price: number;
  fixed_menu_price: number;
  is_custom: boolean;
  is_active: boolean;
  dishes?: MenuDish[];
  created_at: string;
  updated_at: string;
}

export interface MenuDish {
  id: string;
  menu_id: string;
  recipe_id: string;
  recipe?: Recipe | null;
  portion_multiplier: number;
  sort_order: number;
}

export interface EventMenu {
  id: string;
  event_id: string;
  menu_id: string | null;
  menu_name: string;
  per_person_price: number;
  cooking_only_charge: number;
  consumables_cost: number;
  notes: string | null;
  created_at: string;
}

export interface EventIngredientPlan {
  id: string;
  event_id: string;
  inventory_item_id: string;
  inventory_item?: InventoryItem | null;
  theoretical_qty: number;
  planned_purchase_qty: number;
  planned_pack_qty?: number | null;
  planned_pack_label?: string | null;
  selected_pack_option_id?: string | null;
  actual_received_qty?: number | null;
  reserved_qty: number;
  issued_qty: number;
  actual_used_qty: number;
  returned_qty: number;
  wastage_qty: number;
  unit: string;
  adjustment_reason: string | null;
  updated_by: string | null;
  updated_at: string;
}

export type StaffLanguage = 'English' | 'Telugu';
export type StaffRateMode = 'daily' | 'per_deksha' | 'daily_plus_deksha' | 'per_guest_tier';

export interface StaffMember {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  photo_path: string | null;
  language_preference: StaffLanguage;
  primary_role: string;
  daily_rate: number;
  rate_mode: StaffRateMode;
  per_deksha_rate: number;
  per_guest_rate: number;
  is_active: boolean;
  notes: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface StaffAllocation {
  id: string;
  event_id: string;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title' | 'event_date' | 'start_time' | 'venue_name'> | null;
  staff_id: string;
  staff?: Pick<StaffMember, 'id' | 'full_name' | 'phone' | 'primary_role' | 'language_preference'> | null;
  allocation_date: string;
  role_on_event: string;
  days_worked: number;
  deksha_count: number;
  daily_rate_snapshot: number;
  rate_mode_snapshot: StaffRateMode;
  per_deksha_rate_snapshot: number;
  per_guest_rate_snapshot: number;
  status: 'assigned' | 'confirmed' | 'completed' | 'cancelled';
  conflict_overridden: boolean;
  override_reason: string | null;
  created_at: string;
}

export interface SalaryLedgerEntry {
  id: string;
  staff_id: string;
  staff?: Pick<StaffMember, 'id' | 'full_name' | 'primary_role'> | null;
  event_id: string | null;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title'> | null;
  allocation_id: string | null;
  entry_type: 'automatic_earning' | 'manual_adjustment' | 'payout_settlement';
  amount: number;
  earned_date: string;
  calculation_notes: string | null;
  created_at: string;
}

export interface VadakamRequest {
  id: string;
  staff_id: string;
  staff?: Pick<StaffMember, 'id' | 'full_name' | 'phone'> | null;
  event_id: string | null;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title'> | null;
  amount: number;
  request_date: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'settled';
  approved_by: string | null;
  approved_at: string | null;
  decision_notes: string | null;
  created_at: string;
}

export interface StaffPayout {
  id: string;
  staff_id: string;
  staff?: Pick<StaffMember, 'id' | 'full_name'> | null;
  payout_date: string;
  gross_earnings_paid: number;
  vadakam_deducted: number;
  net_paid: number;
  payment_method: string;
  notes: string | null;
  created_at: string;
}

export interface EventTask {
  id: string;
  event_id: string | null;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title' | 'event_date'> | null;
  title: string;
  description: string | null;
  assigned_to_name: string | null;
  due_date: string | null;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  completed_at: string | null;
  created_at: string;
}

export interface PartnerAssignment {
  id: string;
  event_id: string;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title' | 'event_date'> | null;
  partner_id: string;
  partner?: VendorPartner | null;
  service_name: string;
  agreed_cost: number;
  confirmation_status: FulfillmentStatus;
  notes: string | null;
  created_at: string;
}

export interface TransportBooking {
  id: string;
  event_id: string;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title' | 'event_date'> | null;
  vehicle_type: string;
  vehicle_number: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  route_summary: string;
  pickup_time: string | null;
  transport_cost: number;
  status: 'scheduled' | 'dispatched' | 'completed' | 'cancelled';
  notes: string | null;
  created_at: string;
}

export interface ExpenseRecord {
  id: string;
  event_id: string | null;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title'> | null;
  category: 'catering' | 'ingredients' | 'partner' | 'staff' | 'transport' | 'materials' | 'utilities' | 'other';
  description: string;
  amount: number;
  expense_date: string;
  paid_to: string | null;
  payment_method: string;
  notes: string | null;
  created_at: string;
}

export interface CustomerPayment {
  id: string;
  event_id: string;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title'> | null;
  customer_id: string;
  customer?: Pick<Customer, 'id' | 'full_name' | 'phone'> | null;
  amount: number;
  payment_date: string;
  payment_method: 'cash' | 'upi' | 'bank_transfer' | 'card' | 'cheque';
  reference_no: string | null;
  notes: string | null;
  created_at: string;
}

export interface EventDocument {
  id: string;
  event_id: string;
  event?: Pick<EventRecord, 'id' | 'booking_ref' | 'title'> | null;
  title: string;
  document_type: string;
  storage_path: string | null;
  notes: string | null;
  created_at: string;
}

export interface EventClosureItem {
  id: string;
  event_id: string;
  label: string;
  is_completed: boolean;
  completed_by: string | null;
  completed_at: string | null;
  notes: string | null;
  sort_order: number;
}
