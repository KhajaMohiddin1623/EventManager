-- MOIN EVENTS — Phase 2 Migration
-- Catalog Categories, Vendors/Partners (Internal), Catalog Items, Event Services, Schedule & Reusable Templates

-- ---------------------------------------------------------------------------
-- 1. Catalog Categories
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalog_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO catalog_categories (name, sort_order) VALUES
  ('Catering', 1),
  ('Menus', 2),
  ('Decoration', 3),
  ('Stage', 4),
  ('Lighting', 5),
  ('Furniture', 6),
  ('Sound System', 7),
  ('Photography', 8),
  ('Video', 9),
  ('Transport', 10),
  ('Other Event Services', 99)
ON CONFLICT (name) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Internal Vendors / Partners (NEVER exposed in customer presentations)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vendors_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  contact_person text,
  phone text NOT NULL,
  email text,
  service_specialty text,
  notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_vendors_partners_updated_at
  BEFORE UPDATE ON vendors_partners
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. MOIN EVENTS Catalog Items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS catalog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES catalog_categories(id) ON DELETE RESTRICT,
  name text NOT NULL,
  description text,
  customer_description text,
  image_url text,
  pricing_method text NOT NULL DEFAULT 'fixed' CHECK (pricing_method IN ('fixed', 'per_person', 'per_unit', 'custom')),
  unit_label text NOT NULL DEFAULT 'item',
  selling_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  internal_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (internal_cost >= 0),
  fulfillment_type text NOT NULL DEFAULT 'in_house' CHECK (fulfillment_type IN ('in_house', 'partner')),
  default_partner_id uuid REFERENCES vendors_partners(id) ON DELETE SET NULL,
  is_available boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_catalog_items_updated_at
  BEFORE UPDATE ON catalog_items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Event Services (Event Builder Cart Items)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  catalog_item_id uuid REFERENCES catalog_items(id) ON DELETE SET NULL,
  category_name text NOT NULL,
  item_name text NOT NULL,
  customer_description text,
  pricing_method text NOT NULL DEFAULT 'fixed' CHECK (pricing_method IN ('fixed', 'per_person', 'per_unit', 'custom')),
  unit_label text NOT NULL DEFAULT 'item',
  quantity numeric(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  use_guest_count boolean NOT NULL DEFAULT false,
  unit_selling_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_selling_price >= 0),
  unit_internal_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_internal_cost >= 0),
  line_selling_total numeric(12,2) GENERATED ALWAYS AS (round(quantity * unit_selling_price, 2)) STORED,
  line_internal_cost numeric(12,2) GENERATED ALWAYS AS (round(quantity * unit_internal_cost, 2)) STORED,
  fulfillment_type text NOT NULL DEFAULT 'in_house' CHECK (fulfillment_type IN ('in_house', 'partner')),
  partner_id uuid REFERENCES vendors_partners(id) ON DELETE SET NULL,
  fulfillment_status text NOT NULL DEFAULT 'unassigned' CHECK (fulfillment_status IN ('unassigned', 'requested', 'confirmed', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_services_event ON event_services (event_id);

CREATE TRIGGER trg_event_services_updated_at
  BEFORE UPDATE ON event_services
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Server-side recalculation of event selling_total & estimated_internal_cost
CREATE OR REPLACE FUNCTION recalculate_event_service_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id uuid;
  v_selling numeric(12,2);
  v_cost numeric(12,2);
BEGIN
  v_event_id := COALESCE(NEW.event_id, OLD.event_id);

  SELECT
    COALESCE(SUM(line_selling_total), 0),
    COALESCE(SUM(line_internal_cost), 0)
  INTO v_selling, v_cost
  FROM event_services
  WHERE event_id = v_event_id
    AND fulfillment_status <> 'cancelled';

  UPDATE events
  SET selling_total = v_selling,
      estimated_internal_cost = v_cost
  WHERE id = v_event_id;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_recalculate_event_service_totals
  AFTER INSERT OR UPDATE OR DELETE ON event_services
  FOR EACH ROW EXECUTE FUNCTION recalculate_event_service_totals();

-- Sync guest-based event_services quantity when event guest_count changes
CREATE OR REPLACE FUNCTION sync_guest_based_services_on_event_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.guest_count IS DISTINCT FROM OLD.guest_count THEN
    UPDATE event_services
    SET quantity = NEW.guest_count
    WHERE event_id = NEW.id AND use_guest_count = true;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sync_guest_services
  AFTER UPDATE OF guest_count ON events
  FOR EACH ROW EXECUTE FUNCTION sync_guest_based_services_on_event_update();

-- ---------------------------------------------------------------------------
-- 5. Event Schedule Items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_schedule_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  time_slot time NOT NULL,
  title text NOT NULL,
  description text,
  responsible_role text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_schedule_event ON event_schedule_items (event_id, time_slot);

-- ---------------------------------------------------------------------------
-- 6. Reusable Event Templates
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  default_event_type_name text NOT NULL,
  suggested_guest_count integer NOT NULL DEFAULT 200 CHECK (suggested_guest_count > 0),
  catering_mode catering_mode NOT NULL DEFAULT 'catering',
  services_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  schedule_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  tasks_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  materials_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  staff_roles_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb,
  internal_notes text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_event_templates_updated_at
  BEFORE UPDATE ON event_templates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_schedule_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active users view catalog categories"
  ON catalog_categories FOR SELECT USING (current_user_is_active());
CREATE POLICY "Authorized users manage catalog categories"
  ON catalog_categories FOR ALL
  USING (has_permission('can_manage_catalog'))
  WITH CHECK (has_permission('can_manage_catalog'));

CREATE POLICY "Active users view partners"
  ON vendors_partners FOR SELECT USING (current_user_is_active());
CREATE POLICY "Authorized users manage partners"
  ON vendors_partners FOR ALL
  USING (has_permission('can_manage_vendors'))
  WITH CHECK (has_permission('can_manage_vendors'));

CREATE POLICY "Active users view catalog items"
  ON catalog_items FOR SELECT USING (current_user_is_active());
CREATE POLICY "Authorized users manage catalog items"
  ON catalog_items FOR ALL
  USING (has_permission('can_manage_catalog'))
  WITH CHECK (has_permission('can_manage_catalog'));

CREATE POLICY "Active users view event services"
  ON event_services FOR SELECT USING (current_user_is_active());
CREATE POLICY "Authorized users manage event services"
  ON event_services FOR ALL
  USING (has_permission('can_edit_bookings'))
  WITH CHECK (has_permission('can_edit_bookings'));

CREATE POLICY "Active users view event schedule"
  ON event_schedule_items FOR SELECT USING (current_user_is_active());
CREATE POLICY "Authorized users manage event schedule"
  ON event_schedule_items FOR ALL
  USING (has_permission('can_edit_bookings'))
  WITH CHECK (has_permission('can_edit_bookings'));

CREATE POLICY "Active users view event templates"
  ON event_templates FOR SELECT USING (current_user_is_active());
CREATE POLICY "Authorized users manage event templates"
  ON event_templates FOR ALL
  USING (has_permission('can_create_bookings'))
  WITH CHECK (has_permission('can_create_bookings'));
