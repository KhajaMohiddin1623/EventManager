-- MOIN EVENTS — Phase 1 Core Migration
-- Auth, RBAC, Business Settings, Customers, Event Types, Core Bookings & Audit Logs

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('owner', 'manager');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM ('draft', 'confirmed', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE catering_mode AS ENUM ('catering', 'cooking_only', 'none');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('unpaid', 'partial', 'paid', 'overdue');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- 2. Shared Timestamp Trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Profiles & RBAC
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  role user_role NOT NULL DEFAULT 'manager',
  is_active boolean NOT NULL DEFAULT true,
  theme_preference text NOT NULL DEFAULT 'light' CHECK (theme_preference IN ('light', 'dark', 'system')),
  permissions jsonb NOT NULL DEFAULT '{
    "can_create_bookings": true,
    "can_edit_bookings": true,
    "can_delete_bookings": false,
    "can_view_financials": false,
    "can_record_payments": true,
    "can_delete_financial_records": false,
    "can_manage_inventory": true,
    "can_adjust_stock": false,
    "can_manage_staff": true,
    "can_override_staff_conflicts": false,
    "can_approve_vadakam": false,
    "can_manage_salary_rules": false,
    "can_manage_catalog": true,
    "can_manage_vendors": true,
    "can_export_backups": false
  }'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Helper functions for RLS (SECURITY DEFINER with fixed search_path)
CREATE OR REPLACE FUNCTION current_user_is_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION is_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid() AND role = 'owner' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION has_permission(perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND is_active = true
      AND (
        role = 'owner'
        OR COALESCE((permissions ->> perm)::boolean, false) = true
      )
  );
$$;

-- Prevent non-owners from escalating their own role, permissions, or active flag
CREATE OR REPLACE FUNCTION guard_profile_privilege_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT is_owner() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.permissions IS DISTINCT FROM OLD.permissions
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Only the Owner can modify role, active status, or permissions.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profile_privilege_fields
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION guard_profile_privilege_fields();

-- Bootstrap first user as Owner if profiles table is empty; subsequent users default to inactive manager unless Owner-provisioned
CREATE OR REPLACE FUNCTION handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_has_any_profile boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM profiles) INTO v_has_any_profile;

  INSERT INTO profiles (id, full_name, email, role, is_active)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'user'), '@', 1)),
    COALESCE(NEW.email, ''),
    CASE WHEN NOT v_has_any_profile THEN 'owner'::user_role ELSE 'manager'::user_role END,
    CASE WHEN NOT v_has_any_profile THEN true ELSE COALESCE((NEW.raw_user_meta_data ->> 'is_active')::boolean, false) END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- 4. Business Settings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS business_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  business_name text NOT NULL DEFAULT 'MOIN EVENTS',
  tagline text NOT NULL DEFAULT 'Event Management & Catering',
  phone text,
  email text,
  address text,
  currency_code text NOT NULL DEFAULT 'INR',
  currency_symbol text NOT NULL DEFAULT '₹',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  default_deksha_guest_ratio integer NOT NULL DEFAULT 50 CHECK (default_deksha_guest_ratio > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES profiles(id)
);

INSERT INTO business_settings (id, business_name)
VALUES (1, 'MOIN EVENTS')
ON CONFLICT (id) DO NOTHING;

CREATE TRIGGER trg_business_settings_updated_at
  BEFORE UPDATE ON business_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Event Types
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  color text NOT NULL DEFAULT '#b45309',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO event_types (name, color, sort_order) VALUES
  ('Wedding', '#b45309', 1),
  ('Reception', '#0f766e', 2),
  ('Engagement', '#be185d', 3),
  ('Birthday', '#2563eb', 4),
  ('Corporate Function', '#4338ca', 5),
  ('Housewarming', '#15803d', 6),
  ('Anniversary', '#9333ea', 7),
  ('Other', '#475569', 99)
ON CONFLICT (name) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 6. Customers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text NOT NULL,
  normalized_phone text GENERATED ALWAYS AS (regexp_replace(phone, '[^0-9+]', '', 'g')) STORED,
  email text,
  address text,
  notes text,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_normalized_phone
  ON customers (normalized_phone)
  WHERE normalized_phone <> '';

CREATE INDEX IF NOT EXISTS idx_customers_name ON customers (lower(full_name));

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON customers
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Events / Internal Bookings
-- ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS booking_ref_seq START 1;

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref text NOT NULL UNIQUE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  event_type_id uuid REFERENCES event_types(id) ON DELETE SET NULL,
  event_type_name text NOT NULL,
  title text NOT NULL,
  event_date date NOT NULL,
  start_time time NOT NULL,
  end_time time, -- Optional per business rule
  venue_name text NOT NULL,
  venue_address text,
  guest_count integer NOT NULL CHECK (guest_count > 0),
  deksha_count integer NOT NULL DEFAULT 0 CHECK (deksha_count >= 0),
  catering_mode catering_mode NOT NULL DEFAULT 'catering',
  initial_services text[] NOT NULL DEFAULT '{}',
  booking_status booking_status NOT NULL DEFAULT 'draft',
  payment_status payment_status NOT NULL DEFAULT 'unpaid',
  selling_total numeric(12,2) NOT NULL DEFAULT 0 CHECK (selling_total >= 0),
  discount_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  net_selling_total numeric(12,2) GENERATED ALWAYS AS (GREATEST(selling_total - discount_amount, 0)) STORED,
  estimated_internal_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (estimated_internal_cost >= 0),
  actual_internal_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (actual_internal_cost >= 0),
  amount_collected numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount_collected >= 0),
  payment_due_date date,
  internal_notes text,
  customer_notes text,
  duplicated_from_event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  created_by uuid REFERENCES profiles(id),
  updated_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_events_date ON events (event_date);
CREATE INDEX IF NOT EXISTS idx_events_customer ON events (customer_id);
CREATE INDEX IF NOT EXISTS idx_events_status ON events (booking_status);

CREATE OR REPLACE FUNCTION assign_booking_ref()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_seq bigint;
BEGIN
  IF NEW.booking_ref IS NULL OR trim(NEW.booking_ref) = '' THEN
    v_seq := nextval('booking_ref_seq');
    NEW.booking_ref := 'ME-' || to_char(NEW.event_date, 'YYYY') || '-' || lpad(v_seq::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_events_assign_ref
  BEFORE INSERT ON events
  FOR EACH ROW EXECUTE FUNCTION assign_booking_ref();

CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 8. Audit Logs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES profiles(id),
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_type, entity_id);

-- ---------------------------------------------------------------------------
-- 9. Row Level Security (RLS)
-- ---------------------------------------------------------------------------
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Active users can view profiles"
  ON profiles FOR SELECT
  USING (current_user_is_active() OR id = auth.uid());

CREATE POLICY "Users can update own safe profile preferences"
  ON profiles FOR UPDATE
  USING (id = auth.uid() AND current_user_is_active())
  WITH CHECK (id = auth.uid() AND current_user_is_active());

CREATE POLICY "Owner can manage all profiles"
  ON profiles FOR ALL
  USING (is_owner())
  WITH CHECK (is_owner());

-- Business Settings
CREATE POLICY "Active users can view business settings"
  ON business_settings FOR SELECT
  USING (current_user_is_active());

CREATE POLICY "Owner can update business settings"
  ON business_settings FOR UPDATE
  USING (is_owner())
  WITH CHECK (is_owner());

-- Event Types
CREATE POLICY "Active users can view event types"
  ON event_types FOR SELECT
  USING (current_user_is_active());

CREATE POLICY "Owner can manage event types"
  ON event_types FOR ALL
  USING (is_owner())
  WITH CHECK (is_owner());

-- Customers
CREATE POLICY "Active users can view customers"
  ON customers FOR SELECT
  USING (current_user_is_active());

CREATE POLICY "Authorized users can insert customers"
  ON customers FOR INSERT
  WITH CHECK (has_permission('can_create_bookings'));

CREATE POLICY "Authorized users can update customers"
  ON customers FOR UPDATE
  USING (has_permission('can_edit_bookings'))
  WITH CHECK (has_permission('can_edit_bookings'));

CREATE POLICY "Owner can delete customers"
  ON customers FOR DELETE
  USING (is_owner());

-- Events
CREATE POLICY "Active users can view events"
  ON events FOR SELECT
  USING (current_user_is_active());

CREATE POLICY "Authorized users can create events"
  ON events FOR INSERT
  WITH CHECK (has_permission('can_create_bookings'));

CREATE POLICY "Authorized users can update events"
  ON events FOR UPDATE
  USING (has_permission('can_edit_bookings'))
  WITH CHECK (has_permission('can_edit_bookings'));

CREATE POLICY "Authorized users can delete events"
  ON events FOR DELETE
  USING (has_permission('can_delete_bookings'));

-- Audit Logs
CREATE POLICY "Active users can insert audit logs"
  ON audit_logs FOR INSERT
  WITH CHECK (current_user_is_active());

CREATE POLICY "Owner can view audit logs"
  ON audit_logs FOR SELECT
  USING (is_owner());
