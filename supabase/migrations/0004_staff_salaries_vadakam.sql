-- MOIN EVENTS — Phase 4 Migration
-- Staff Management, Saved-DB Conflict Detection & Override Audit, Automatic Salary Ledger & Vadakam

-- ---------------------------------------------------------------------------
-- 1. Staff Members
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  photo_path text,
  language_preference text NOT NULL DEFAULT 'English' CHECK (language_preference IN ('English', 'Telugu')),
  primary_role text NOT NULL DEFAULT 'General Crew',
  daily_rate numeric(12,2) NOT NULL DEFAULT 0 CHECK (daily_rate >= 0),
  rate_mode text NOT NULL DEFAULT 'daily' CHECK (rate_mode IN ('daily', 'per_deksha', 'daily_plus_deksha', 'per_guest_tier')),
  per_deksha_rate numeric(12,2) NOT NULL DEFAULT 0 CHECK (per_deksha_rate >= 0),
  per_guest_rate numeric(12,2) NOT NULL DEFAULT 0 CHECK (per_guest_rate >= 0),
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_staff_members_updated_at
  BEFORE UPDATE ON staff_members
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Staff Allocations
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES staff_members(id) ON DELETE RESTRICT,
  allocation_date date NOT NULL,
  role_on_event text NOT NULL,
  days_worked numeric(5,2) NOT NULL DEFAULT 1 CHECK (days_worked > 0),
  deksha_count integer NOT NULL DEFAULT 0 CHECK (deksha_count >= 0),
  daily_rate_snapshot numeric(12,2) NOT NULL DEFAULT 0,
  rate_mode_snapshot text NOT NULL DEFAULT 'daily',
  per_deksha_rate_snapshot numeric(12,2) NOT NULL DEFAULT 0,
  per_guest_rate_snapshot numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'confirmed', 'completed', 'cancelled')),
  conflict_overridden boolean NOT NULL DEFAULT false,
  override_reason text,
  override_by uuid REFERENCES profiles(id),
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, staff_id)
);

CREATE INDEX IF NOT EXISTS idx_staff_allocations_staff_date ON staff_allocations (staff_id, allocation_date);

CREATE TRIGGER trg_staff_allocations_updated_at
  BEFORE UPDATE ON staff_allocations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Conflict check + allocation RPC against saved database records
CREATE OR REPLACE FUNCTION allocate_staff_to_event(
  p_event_id uuid,
  p_staff_id uuid,
  p_role_on_event text,
  p_days_worked numeric DEFAULT 1,
  p_deksha_count integer DEFAULT NULL,
  p_override_conflict boolean DEFAULT false,
  p_override_reason text DEFAULT NULL
)
RETURNS staff_allocations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event events;
  v_staff staff_members;
  v_conflict RECORD;
  v_row staff_allocations;
BEGIN
  IF NOT has_permission('can_manage_staff') THEN
    RAISE EXCEPTION 'Permission can_manage_staff is required.';
  END IF;

  SELECT * INTO v_event FROM events WHERE id = p_event_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found.';
  END IF;

  SELECT * INTO v_staff FROM staff_members WHERE id = p_staff_id;
  IF NOT FOUND OR NOT v_staff.is_active THEN
    RAISE EXCEPTION 'Active staff member not found.';
  END IF;

  SELECT sa.id, e.booking_ref, e.title, e.start_time
  INTO v_conflict
  FROM staff_allocations sa
  JOIN events e ON e.id = sa.event_id
  WHERE sa.staff_id = p_staff_id
    AND sa.allocation_date = v_event.event_date
    AND sa.event_id <> p_event_id
    AND sa.status <> 'cancelled'
    AND e.booking_status <> 'cancelled'
  LIMIT 1;

  IF FOUND THEN
    IF NOT p_override_conflict THEN
      RAISE EXCEPTION 'STAFF_CONFLICT: % is already allocated on % to % (%).',
        v_staff.full_name, v_event.event_date, v_conflict.booking_ref, v_conflict.title;
    END IF;

    IF NOT has_permission('can_override_staff_conflicts') THEN
      RAISE EXCEPTION 'Permission can_override_staff_conflicts is required to override scheduling conflicts.';
    END IF;

    IF p_override_reason IS NULL OR trim(p_override_reason) = '' THEN
      RAISE EXCEPTION 'An override reason is required when overriding a staff conflict.';
    END IF;
  END IF;

  INSERT INTO staff_allocations (
    event_id,
    staff_id,
    allocation_date,
    role_on_event,
    days_worked,
    deksha_count,
    daily_rate_snapshot,
    rate_mode_snapshot,
    per_deksha_rate_snapshot,
    per_guest_rate_snapshot,
    conflict_overridden,
    override_reason,
    override_by,
    created_by
  ) VALUES (
    p_event_id,
    p_staff_id,
    v_event.event_date,
    COALESCE(NULLIF(trim(p_role_on_event), ''), v_staff.primary_role),
    COALESCE(p_days_worked, 1),
    COALESCE(p_deksha_count, v_event.deksha_count, 0),
    v_staff.daily_rate,
    v_staff.rate_mode,
    v_staff.per_deksha_rate,
    v_staff.per_guest_rate,
    (v_conflict.id IS NOT NULL),
    CASE WHEN v_conflict.id IS NOT NULL THEN trim(p_override_reason) ELSE NULL END,
    CASE WHEN v_conflict.id IS NOT NULL THEN auth.uid() ELSE NULL END,
    auth.uid()
  )
  ON CONFLICT (event_id, staff_id) DO UPDATE SET
    role_on_event = EXCLUDED.role_on_event,
    days_worked = EXCLUDED.days_worked,
    deksha_count = EXCLUDED.deksha_count,
    status = 'assigned',
    conflict_overridden = EXCLUDED.conflict_overridden,
    override_reason = EXCLUDED.override_reason,
    override_by = EXCLUDED.override_by
  RETURNING * INTO v_row;

  IF v_conflict.id IS NOT NULL THEN
    INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, reason, metadata)
    VALUES (
      auth.uid(),
      'staff_conflict_override',
      'staff_allocation',
      v_row.id,
      trim(p_override_reason),
      jsonb_build_object(
        'staff_id', p_staff_id,
        'event_id', p_event_id,
        'conflicting_booking_ref', v_conflict.booking_ref,
        'allocation_date', v_event.event_date
      )
    );
  END IF;

  RETURN v_row;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Salary Ledger & Automatic Post-Event Credit
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS salary_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff_members(id) ON DELETE RESTRICT,
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  allocation_id uuid UNIQUE REFERENCES staff_allocations(id) ON DELETE SET NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('automatic_earning', 'manual_adjustment', 'payout_settlement')),
  amount numeric(12,2) NOT NULL,
  earned_date date NOT NULL DEFAULT CURRENT_DATE,
  calculation_notes text,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_salary_ledger_staff ON salary_ledger (staff_id, earned_date DESC);

-- Idempotent function: credits salary ONLY after event_date has passed (never double-credits)
CREATE OR REPLACE FUNCTION credit_due_staff_salaries()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
  v_rec RECORD;
  v_amount numeric(12,2);
  v_deksha integer;
BEGIN
  IF NOT current_user_is_active() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  FOR v_rec IN
    SELECT
      sa.*,
      e.event_date,
      e.guest_count,
      e.deksha_count AS event_deksha_count,
      e.booking_ref
    FROM staff_allocations sa
    JOIN events e ON e.id = sa.event_id
    LEFT JOIN salary_ledger sl ON sl.allocation_id = sa.id
    WHERE sl.id IS NULL
      AND sa.status <> 'cancelled'
      AND e.booking_status <> 'cancelled'
      AND e.event_date < CURRENT_DATE
  LOOP
    v_deksha := GREATEST(v_rec.deksha_count, v_rec.event_deksha_count, 0);

    IF v_rec.rate_mode_snapshot = 'daily' THEN
      v_amount := round(v_rec.daily_rate_snapshot * v_rec.days_worked, 2);
    ELSIF v_rec.rate_mode_snapshot = 'per_deksha' THEN
      v_amount := round(v_deksha * v_rec.per_deksha_rate_snapshot, 2);
    ELSIF v_rec.rate_mode_snapshot = 'daily_plus_deksha' THEN
      v_amount := round((v_rec.daily_rate_snapshot * v_rec.days_worked) + (v_deksha * v_rec.per_deksha_rate_snapshot), 2);
    ELSIF v_rec.rate_mode_snapshot = 'per_guest_tier' THEN
      v_amount := round(v_rec.guest_count * v_rec.per_guest_rate_snapshot, 2);
    ELSE
      v_amount := round(v_rec.daily_rate_snapshot * v_rec.days_worked, 2);
    END IF;

    INSERT INTO salary_ledger (
      staff_id, event_id, allocation_id, entry_type, amount, earned_date, calculation_notes, created_by
    ) VALUES (
      v_rec.staff_id,
      v_rec.event_id,
      v_rec.id,
      'automatic_earning',
      v_amount,
      v_rec.event_date,
      format('%s · Mode: %s · Days: %s · Deksha: %s · Guests: %s',
        v_rec.booking_ref, v_rec.rate_mode_snapshot, v_rec.days_worked, v_deksha, v_rec.guest_count),
      auth.uid()
    )
    ON CONFLICT (allocation_id) DO NOTHING;

    UPDATE staff_allocations SET status = 'completed' WHERE id = v_rec.id AND status IN ('assigned', 'confirmed');
    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4. Vadakam (Staff Advances) & Approvals
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vadakam_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff_members(id) ON DELETE RESTRICT,
  event_id uuid REFERENCES events(id) ON DELETE SET NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  request_date date NOT NULL DEFAULT CURRENT_DATE,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'settled')),
  approved_by uuid REFERENCES profiles(id),
  approved_at timestamptz,
  decision_notes text,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_vadakam_requests_updated_at
  BEFORE UPDATE ON vadakam_requests
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE OR REPLACE FUNCTION decide_vadakam_request(
  p_request_id uuid,
  p_status text,
  p_notes text DEFAULT NULL
)
RETURNS vadakam_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row vadakam_requests;
BEGIN
  IF NOT has_permission('can_approve_vadakam') THEN
    RAISE EXCEPTION 'Permission can_approve_vadakam is required.';
  END IF;

  IF p_status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid decision status.';
  END IF;

  UPDATE vadakam_requests
  SET status = p_status,
      approved_by = auth.uid(),
      approved_at = now(),
      decision_notes = p_notes
  WHERE id = p_request_id AND status = 'pending'
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending Vadakam request not found.';
  END IF;

  RETURN v_row;
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Staff Salary Payouts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff_members(id) ON DELETE RESTRICT,
  payout_date date NOT NULL DEFAULT CURRENT_DATE,
  gross_earnings_paid numeric(12,2) NOT NULL CHECK (gross_earnings_paid >= 0),
  vadakam_deducted numeric(12,2) NOT NULL DEFAULT 0 CHECK (vadakam_deducted >= 0),
  net_paid numeric(12,2) GENERATED ALWAYS AS (GREATEST(gross_earnings_paid - vadakam_deducted, 0)) STORED,
  payment_method text NOT NULL DEFAULT 'cash',
  notes text,
  created_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 6. Storage Bucket for Staff Photos (Private)
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('staff-photos', 'staff-photos', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Active staff users can view staff photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'staff-photos' AND current_user_is_active());

CREATE POLICY "Staff managers can upload staff photos"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'staff-photos' AND has_permission('can_manage_staff'));

CREATE POLICY "Staff managers can update staff photos"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'staff-photos' AND has_permission('can_manage_staff'));

-- ---------------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE salary_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE vadakam_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active users view staff members" ON staff_members FOR SELECT USING (current_user_is_active());
CREATE POLICY "Staff managers edit staff members" ON staff_members FOR ALL USING (has_permission('can_manage_staff')) WITH CHECK (has_permission('can_manage_staff'));

CREATE POLICY "Active users view staff allocations" ON staff_allocations FOR SELECT USING (current_user_is_active());
CREATE POLICY "Staff managers manage staff allocations" ON staff_allocations FOR ALL USING (has_permission('can_manage_staff')) WITH CHECK (has_permission('can_manage_staff'));

CREATE POLICY "Active users view salary ledger" ON salary_ledger FOR SELECT USING (current_user_is_active());
CREATE POLICY "Salary managers adjust salary ledger" ON salary_ledger FOR INSERT WITH CHECK (has_permission('can_manage_salary_rules'));
CREATE POLICY "Authorized users delete salary entries" ON salary_ledger FOR DELETE USING (has_permission('can_delete_financial_records'));

CREATE POLICY "Active users view vadakam requests" ON vadakam_requests FOR SELECT USING (current_user_is_active());
CREATE POLICY "Staff managers create vadakam requests" ON vadakam_requests FOR INSERT WITH CHECK (has_permission('can_manage_staff'));
CREATE POLICY "Approvers update vadakam requests" ON vadakam_requests FOR UPDATE USING (has_permission('can_approve_vadakam')) WITH CHECK (has_permission('can_approve_vadakam'));

CREATE POLICY "Authorized users view staff payouts" ON staff_payouts FOR SELECT USING (has_permission('can_view_financials') OR has_permission('can_manage_salary_rules'));
CREATE POLICY "Salary managers insert payouts" ON staff_payouts FOR INSERT WITH CHECK (has_permission('can_manage_salary_rules'));
CREATE POLICY "Authorized users delete payouts" ON staff_payouts FOR DELETE USING (has_permission('can_delete_financial_records'));
