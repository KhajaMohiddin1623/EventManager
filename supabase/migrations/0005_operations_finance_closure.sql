-- MOIN EVENTS — Phase 5 & 6 Migration
-- Tasks, Partner Assignments, Transport, Expenses, Payments, Documents & Event Closure

-- ---------------------------------------------------------------------------
-- 1. Operational Tasks
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  assigned_to_name text,
  due_date date,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  completed_at timestamptz,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_event_tasks_event ON event_tasks (event_id);

CREATE TRIGGER trg_event_tasks_updated_at
  BEFORE UPDATE ON event_tasks
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Partner Assignments (Internal Vendor Coordination)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS partner_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  partner_id uuid NOT NULL REFERENCES vendors_partners(id) ON DELETE RESTRICT,
  service_name text NOT NULL,
  agreed_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (agreed_cost >= 0),
  confirmation_status text NOT NULL DEFAULT 'requested' CHECK (confirmation_status IN ('unassigned', 'requested', 'confirmed', 'completed', 'cancelled')),
  notes text,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_partner_assignments_updated_at
  BEFORE UPDATE ON partner_assignments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Transport Bookings
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transport_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  vehicle_type text NOT NULL,
  vehicle_number text,
  driver_name text,
  driver_phone text,
  route_summary text NOT NULL,
  pickup_time time,
  transport_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (transport_cost >= 0),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'dispatched', 'completed', 'cancelled')),
  notes text,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_transport_bookings_updated_at
  BEFORE UPDATE ON transport_bookings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Expenses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  category text NOT NULL CHECK (category IN ('catering', 'ingredients', 'partner', 'staff', 'transport', 'materials', 'utilities', 'other')),
  description text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  paid_to text,
  payment_method text NOT NULL DEFAULT 'cash',
  notes text,
  recorded_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expenses_event ON expenses (event_id);

-- ---------------------------------------------------------------------------
-- 5. Customer Payments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  payment_method text NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'upi', 'bank_transfer', 'card', 'cheque')),
  reference_no text,
  notes text,
  recorded_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_payments_event ON customer_payments (event_id);

-- Auto-recalculate events.amount_collected & payment_status on payment insert/update/delete
CREATE OR REPLACE FUNCTION sync_event_payment_summary()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id uuid;
  v_collected numeric(12,2);
  v_net_total numeric(12,2);
  v_due_date date;
  v_status payment_status;
BEGIN
  v_event_id := COALESCE(NEW.event_id, OLD.event_id);

  SELECT COALESCE(SUM(amount), 0) INTO v_collected
  FROM customer_payments
  WHERE event_id = v_event_id;

  SELECT net_selling_total, payment_due_date
  INTO v_net_total, v_due_date
  FROM events
  WHERE id = v_event_id;

  IF v_net_total > 0 AND v_collected >= v_net_total THEN
    v_status := 'paid';
  ELSIF v_due_date IS NOT NULL AND v_due_date < CURRENT_DATE AND v_collected < v_net_total THEN
    v_status := 'overdue';
  ELSIF v_collected > 0 THEN
    v_status := 'partial';
  ELSE
    v_status := 'unpaid';
  END IF;

  UPDATE events
  SET amount_collected = v_collected,
      payment_status = v_status
  WHERE id = v_event_id;

  RETURN NULL;
END;
$$;

CREATE TRIGGER trg_sync_event_payment_summary
  AFTER INSERT OR UPDATE OR DELETE ON customer_payments
  FOR EACH ROW EXECUTE FUNCTION sync_event_payment_summary();

-- ---------------------------------------------------------------------------
-- 6. Event Documents & Closure Checklists
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS event_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  title text NOT NULL,
  document_type text NOT NULL DEFAULT 'quotation',
  storage_path text,
  notes text,
  uploaded_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS event_closure_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  label text NOT NULL,
  is_completed boolean NOT NULL DEFAULT false,
  completed_by uuid REFERENCES profiles(id),
  completed_at timestamptz,
  notes text,
  sort_order integer NOT NULL DEFAULT 0
);

-- Storage bucket for event documents (private)
INSERT INTO storage.buckets (id, name, public)
VALUES ('event-documents', 'event-documents', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Active users view event documents bucket"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'event-documents' AND current_user_is_active());

CREATE POLICY "Active users upload event documents bucket"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'event-documents' AND has_permission('can_edit_bookings'));

-- ---------------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE event_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE transport_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_closure_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active users view tasks" ON event_tasks FOR SELECT USING (current_user_is_active());
CREATE POLICY "Booking editors manage tasks" ON event_tasks FOR ALL USING (has_permission('can_edit_bookings')) WITH CHECK (has_permission('can_edit_bookings'));

CREATE POLICY "Active users view partner assignments" ON partner_assignments FOR SELECT USING (current_user_is_active());
CREATE POLICY "Vendor managers manage partner assignments" ON partner_assignments FOR ALL USING (has_permission('can_manage_vendors')) WITH CHECK (has_permission('can_manage_vendors'));

CREATE POLICY "Active users view transport" ON transport_bookings FOR SELECT USING (current_user_is_active());
CREATE POLICY "Booking editors manage transport" ON transport_bookings FOR ALL USING (has_permission('can_edit_bookings')) WITH CHECK (has_permission('can_edit_bookings'));

CREATE POLICY "Authorized users view expenses" ON expenses FOR SELECT USING (has_permission('can_view_financials') OR has_permission('can_record_payments'));
CREATE POLICY "Authorized users record expenses" ON expenses FOR INSERT WITH CHECK (has_permission('can_record_payments'));
CREATE POLICY "Authorized users delete expenses" ON expenses FOR DELETE USING (has_permission('can_delete_financial_records'));

CREATE POLICY "Active users view payments" ON customer_payments FOR SELECT USING (current_user_is_active());
CREATE POLICY "Authorized users record payments" ON customer_payments FOR INSERT WITH CHECK (has_permission('can_record_payments'));
CREATE POLICY "Authorized users delete payments" ON customer_payments FOR DELETE USING (has_permission('can_delete_financial_records'));

CREATE POLICY "Active users view event documents" ON event_documents FOR SELECT USING (current_user_is_active());
CREATE POLICY "Booking editors manage event documents" ON event_documents FOR ALL USING (has_permission('can_edit_bookings')) WITH CHECK (has_permission('can_edit_bookings'));

CREATE POLICY "Active users view closure items" ON event_closure_items FOR SELECT USING (current_user_is_active());
CREATE POLICY "Booking editors manage closure items" ON event_closure_items FOR ALL USING (has_permission('can_edit_bookings')) WITH CHECK (has_permission('can_edit_bookings'));
